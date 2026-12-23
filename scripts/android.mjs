// Creates the Android project on first run, then copies the latest build into it.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const run = c => execSync(c, { stdio: 'inherit' });
if (!fs.existsSync('android')) run('npx cap add android'); else run('npx cap sync android');

// App icon and launch screen. Vector files, so the default PNG versions are removed.
const res = 'android/app/src/main/res/';
for (const d of fs.readdirSync(res)) {
  if (/^mipmap-\w*dpi$/.test(d)) fs.rmSync(res + d, { recursive: true });
  else if (/^drawable/.test(d)) fs.rmSync(`${res}${d}/splash.png`, { force: true });
}
fs.cpSync('assets/android', res, { recursive: true });
console.log('Ludo icon added');

// Version: <nativeVersion>.0.<build>. The first number changes only when a new APK must be installed.
const { updates } = JSON.parse(fs.readFileSync('package.json', 'utf8')), build = +(process.env.BUILD || 1);
const gradle = 'android/app/build.gradle';
fs.writeFileSync(gradle, fs.readFileSync(gradle, 'utf8')
  .replace(/versionCode \d+/, `versionCode ${build}`)
  .replace(/versionName "[^"]*"/, `versionName "${updates.nativeVersion}.0.${build}"`)
  .replace('minifyEnabled true', 'minifyEnabled false'));
console.log(`Version ${updates.nativeVersion}.0.${build}`);

// Green behind the status and navigation bars, matching the app.
const styles = res + 'values/styles.xml';
let theme = fs.readFileSync(styles, 'utf8');
if (!theme.includes('android:windowBackground')) {
  theme = theme.replace('<item name="android:background">@null</item>', '<item name="android:background">@null</item>\n        <item name="android:windowBackground">@color/ludo_green</item>');
  fs.writeFileSync(styles, theme);
  // Must be a colour, not a drawable: Capacitor reads it as one to paint beside the camera cut-out.
  fs.writeFileSync(res + 'values/ludo_colors.xml', '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ludo_green">#1d4a41</color>\n</resources>\n');
}

// Keep the bars hidden during play (a swipe only peeks at them) and draw beside the camera cut-out.
const { appId } = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
fs.writeFileSync(`android/app/src/main/java/${appId.replaceAll('.', '/')}/MainActivity.java`, `package ${appId};

import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
            .setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
`);
