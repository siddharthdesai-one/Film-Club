// Turns the generated Capacitor Android project into an Android TV / Fire TV / Google TV app:
// - shows up on the TV home screen (Leanback launcher + banner)
// - doesn't require a touch screen
// - drops pop-up windows and stops players from swapping the app for an ad page
// Run after `npx cap add android` (npm run tv:prepare does all of it).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { iconPng } from './icon-art.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appDir = join(root, 'android', 'app', 'src', 'main');
const manifestPath = join(appDir, 'AndroidManifest.xml');
if (!existsSync(manifestPath)) {
  console.error('android/ not found. Run `npx cap add android` first.');
  process.exit(1);
}

let manifest = await readFile(manifestPath, 'utf8');
if (!manifest.includes('android.software.leanback')) {
  manifest = manifest.replace(
    /<application/,
    `<uses-feature android:name="android.software.leanback" android:required="false" />
    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />

    <application`,
  );
}
if (!manifest.includes('android:banner')) {
  manifest = manifest.replace(/<application/, '<application\n        android:banner="@drawable/banner"\n        android:usesCleartextTraffic="true"');
}
if (!manifest.includes('LEANBACK_LAUNCHER')) {
  manifest = manifest.replace(
    /<category android:name="android.intent.category.LAUNCHER" \/>/,
    '<category android:name="android.intent.category.LAUNCHER" />\n                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />',
  );
}
// landscape only, and hardware-accelerated drawing/video decoding for the whole app
if (!manifest.includes('android:screenOrientation')) {
  manifest = manifest.replace(/<activity(\s)/, '<activity android:screenOrientation="landscape"$1');
}
if (!manifest.includes('android:hardwareAccelerated')) {
  manifest = manifest.replace(/<application/, '<application\n        android:hardwareAccelerated="true"');
}
await writeFile(manifestPath, manifest);

// TV home-screen banner (320x180), drawn as a vector so no image files are needed
await mkdir(join(appDir, 'res', 'drawable'), { recursive: true });
await writeFile(join(appDir, 'res', 'drawable', 'banner.xml'), `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="320dp" android:height="180dp" android:viewportWidth="320" android:viewportHeight="180">
    <path android:fillColor="#120F0B" android:pathData="M0,0h320v180h-320z"/>
    <path android:fillColor="#F2B65A" android:fillType="evenOdd" android:pathData="M26.0,90.0a44,44 0 1,0 88,0a44,44 0 1,0 -88,0M63.0,90.0a7,7 0 1,0 14,0a7,7 0 1,0 -14,0M61.0,66.0a9,9 0 1,0 18,0a9,9 0 1,0 -18,0M83.8,82.6a9,9 0 1,0 18,0a9,9 0 1,0 -18,0M75.1,109.4a9,9 0 1,0 18,0a9,9 0 1,0 -18,0M46.9,109.4a9,9 0 1,0 18,0a9,9 0 1,0 -18,0M38.2,82.6a9,9 0 1,0 18,0a9,9 0 1,0 -18,0"/>
    <path android:fillColor="#FFE7B8" android:pathData="M130,50h34v10h-24v8h20v10h-20v12h-10zM170,50h10v40h-10zM186,50h10v30h22v10h-32zM224,50h10l9,16 9,-16h10v40h-10v-24l-9,15 -9,-15v24h-10z"/>
    <path android:fillColor="#FFE7B8" android:fillType="evenOdd" android:pathData="M130,100h32v10h-22v20h22v10h-32zM168,100h10v30h22v10h-32zM206,100h10v30h14v-30h10v40h-34zM246,100h26l6,6v9l-4,5 4,5v9l-6,6h-26zM256,108h12v8h-12zM256,124h12v8h-12z"/>
</vector>
`);

// App icon: the Film Club reel everywhere the TV shows an app icon (Fire TV, Google TV, Settings > Apps),
// replacing Capacitor's default. Older TVs use the PNGs; Android 8+ uses the adaptive icon (dark tile + reel).
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [name, k] of Object.entries(densities)) {
  const dir = join(appDir, 'res', `mipmap-${name}`);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'ic_launcher.png'), iconPng(Math.round(48 * k), 'square'));
  await writeFile(join(dir, 'ic_launcher_round.png'), iconPng(Math.round(48 * k), 'round'));
  await writeFile(join(dir, 'ic_launcher_foreground.png'), iconPng(Math.round(108 * k), 'foreground'));
}
await mkdir(join(appDir, 'res', 'mipmap-anydpi-v26'), { recursive: true });
const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;
await writeFile(join(appDir, 'res', 'mipmap-anydpi-v26', 'ic_launcher.xml'), adaptive);
await writeFile(join(appDir, 'res', 'mipmap-anydpi-v26', 'ic_launcher_round.xml'), adaptive);
await mkdir(join(appDir, 'res', 'values'), { recursive: true });
await writeFile(join(appDir, 'res', 'values', 'ic_launcher_background.xml'), `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#120F0B</color>
</resources>
`);
// make sure the manifest points at these icons
if (!/android:icon=/.test(manifest)) {
  manifest = manifest.replace(/<application/, '<application\n        android:icon="@mipmap/ic_launcher"\n        android:roundIcon="@mipmap/ic_launcher_round"');
  await writeFile(manifestPath, manifest);
}

// The frame bridge lets Film Club's own player controls (play/pause, skip, subtitles) drive the video inside
// the player frame, so the remote never has to operate the streaming website itself.
const bridge = await readFile(join(root, 'electron', 'frame-bridge.js'), 'utf8');
if (/[^\x00-\x7f]/.test(bridge)) { console.error('frame-bridge.js must be ASCII'); process.exit(1); }

// androidx.webkit provides addDocumentStartJavaScript (script in every frame)
const gradlePath = join(root, 'android', 'app', 'build.gradle');
let gradle = await readFile(gradlePath, 'utf8');
if (!gradle.includes('androidx.webkit:webkit')) {
  gradle = gradle.replace(/dependencies\s*\{/, 'dependencies {\n    implementation "androidx.webkit:webkit:1.11.0"');
  await writeFile(gradlePath, gradle);
}

// MainActivity: block pop-ups and ad redirects, and add the frame bridge
const javaRoot = join(appDir, 'java', 'club', 'film', 'tv');
await mkdir(javaRoot, { recursive: true });
await writeFile(join(javaRoot, 'MainActivity.java'), `package club.film.tv;

import android.os.Bundle;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.util.Collections;
import java.util.HashSet;

public class MainActivity extends BridgeActivity {
    private static final String FRAME_BRIDGE = ${JSON.stringify(bridge)};

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView webView = this.bridge.getWebView();
        WebSettings s = webView.getSettings();
        // With multiple windows "supported" but never created, pop-up ads are simply dropped.
        s.setSupportMultipleWindows(true);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(webView, FRAME_BRIDGE, new HashSet<>(Collections.singletonList("*")));
        }
        this.bridge.setWebViewClient(new BridgeWebViewClient(this.bridge) {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String host = request.getUrl().getHost();
                // Players may try to replace the whole app with an ad page: refuse.
                if (request.isForMainFrame() && host != null && !host.equals("localhost")) return true;
                return super.shouldOverrideUrlLoading(view, request);
            }

            // Low memory on the TV can kill the page's renderer. Without this the whole app crashes;
            // with it Film Club simply restarts its screen (profiles, progress and lists are saved). Android 8+ only.
            @android.annotation.TargetApi(26)
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                MainActivity.this.recreate();
                return true;
            }
        });
    }
}
`);
console.log('Android TV patch applied.');
