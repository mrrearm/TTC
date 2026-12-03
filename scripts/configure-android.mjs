import fs from 'fs';
import path from 'path';

const rootDir = process.cwd();
const androidAppDir = path.join(rootDir, 'android', 'app', 'src', 'main');
const androidResDir = path.join(androidAppDir, 'res');
const manifestPath = path.join(androidAppDir, 'AndroidManifest.xml');
const javaPackageDir = path.join(androidAppDir, 'java', 'com', 'taptochat', 'app');

if (!fs.existsSync(manifestPath)) {
  console.error('Android project not found. Run "npx cap add android" first.');
  process.exit(1);
}

// 1. Inject Bluetooth LE & Nearby permissions into AndroidManifest.xml
let manifest = fs.readFileSync(manifestPath, 'utf8');

const permissionsToAdd = [
  '    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />',
  '    <uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />',
  '    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" />',
  '    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />',
  '    <uses-permission android:name="android.permission.BLUETOOTH_ADVERTISE" />',
  '    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" android:maxSdkVersion="30" />',
  '    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" android:maxSdkVersion="30" />',
  '    <uses-permission android:name="android.permission.NEARBY_WIFI_DEVICES" />',
  '    <uses-feature android:name="android.hardware.bluetooth_le" android:required="false" />',
];

const missingPermissions = permissionsToAdd.filter((line) => {
  const match = line.match(/android:name="([^"]+)"/);
  return match ? !manifest.includes(match[1]) : false;
});

if (missingPermissions.length > 0) {
  manifest = manifest.replace(
    '</manifest>',
    `\n    <!-- Tap To Chat Bluetooth LE & Offline Proximity Permissions -->\n${missingPermissions.join('\n')}\n</manifest>`
  );
  console.log(`Added ${missingPermissions.length} Bluetooth/Nearby permissions to AndroidManifest.xml`);
}

if (!manifest.includes('android:windowSoftInputMode=')) {
  manifest = manifest.replace(
    /<activity\b([^>]*android:name="[^"]*MainActivity"[^>]*)>/,
    '<activity$1 android:windowSoftInputMode="adjustResize">'
  );
  console.log('Set android:windowSoftInputMode="adjustResize" on MainActivity');
} else {
  manifest = manifest.replace(
    /android:windowSoftInputMode="[^"]*"/,
    'android:windowSoftInputMode="adjustResize"'
  );
}

fs.writeFileSync(manifestPath, manifest, 'utf8');

// 2. Write Native Android Bluetooth Plugin (TtcBluetoothPlugin.java)
// Handles Android 12+ runtime permissions, native "Enable Bluetooth" dialog, and real BLE scanning inside WebView.
fs.mkdirSync(javaPackageDir, { recursive: true });

const ttcBluetoothPluginJava = `package com.taptochat.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

@CapacitorPlugin(
    name = "TtcBluetooth",
    permissions = {
        @Permission(
            alias = "bluetooth31",
            strings = {
                Manifest.permission.BLUETOOTH_SCAN,
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_ADVERTISE
            }
        ),
        @Permission(
            alias = "location",
            strings = {
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION
            }
        )
    }
)
public class TtcBluetoothPlugin extends Plugin {

    private BluetoothAdapter getBluetoothAdapter() {
        BluetoothManager manager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        return manager != null ? manager.getAdapter() : null;
    }

    private boolean hasRequiredBluetoothPermissions() {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return (
                ContextCompat.checkSelfPermission(ctx, Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED &&
                ContextCompat.checkSelfPermission(ctx, Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED
            );
        }
        return ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private JSObject buildStatusObject(BluetoothAdapter adapter) {
        JSObject res = new JSObject();
        res.put("supported", adapter != null);
        res.put("permissionsGranted", hasRequiredBluetoothPermissions());
        boolean enabled = false;
        if (adapter != null) {
            try {
                enabled = adapter.isEnabled();
            } catch (SecurityException ignored) {
                enabled = false;
            }
        }
        res.put("enabled", enabled);
        return res;
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        BluetoothAdapter adapter = getBluetoothAdapter();
        call.resolve(buildStatusObject(adapter));
    }

    @PluginMethod
    public void ensureReadyAndEnable(PluginCall call) {
        BluetoothAdapter adapter = getBluetoothAdapter();
        if (adapter == null) {
            JSObject res = buildStatusObject(null);
            res.put("message", "Questo dispositivo non dispone di hardware Bluetooth.");
            call.resolve(res);
            return;
        }

        if (!hasRequiredBluetoothPermissions()) {
            String alias = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? "bluetooth31" : "location";
            requestPermissionForAlias(alias, call, "onPermissionsForEnable");
            return;
        }

        promptEnableIfNeeded(call, adapter);
    }

    @PermissionCallback
    private void onPermissionsForEnable(PluginCall call) {
        BluetoothAdapter adapter = getBluetoothAdapter();
        if (!hasRequiredBluetoothPermissions()) {
            JSObject res = buildStatusObject(adapter);
            res.put("message", "Permessi Bluetooth negati. Abilita 'Dispositivi nelle vicinanze' nelle impostazioni app.");
            call.resolve(res);
            return;
        }
        promptEnableIfNeeded(call, adapter);
    }

    @SuppressLint("MissingPermission")
    private void promptEnableIfNeeded(PluginCall call, BluetoothAdapter adapter) {
        try {
            if (adapter.isEnabled()) {
                JSObject res = buildStatusObject(adapter);
                res.put("message", "Bluetooth attivo e pronto.");
                call.resolve(res);
                return;
            }
            Intent enableIntent = new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE);
            startActivityForResult(call, enableIntent, "onEnableBluetoothResult");
        } catch (SecurityException e) {
            JSObject res = buildStatusObject(adapter);
            res.put("message", "Permesso Bluetooth richiesto: " + e.getMessage());
            call.resolve(res);
        } catch (Exception e) {
            JSObject res = buildStatusObject(adapter);
            res.put("message", "Impossibile aprire la finestra di attivazione Bluetooth.");
            call.resolve(res);
        }
    }

    @ActivityCallback
    private void onEnableBluetoothResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        BluetoothAdapter adapter = getBluetoothAdapter();
        JSObject res = buildStatusObject(adapter);
        if (result != null && result.getResultCode() == Activity.RESULT_OK) {
            res.put("enabled", true);
            res.put("message", "Bluetooth attivato correttamente.");
        } else {
            res.put("message", "Attivazione Bluetooth annullata dall'utente.");
        }
        call.resolve(res);
    }

    @PluginMethod
    public void openBluetoothSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Impossibile aprire le impostazioni Bluetooth: " + e.getMessage());
        }
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public void scanDevices(PluginCall call) {
        BluetoothAdapter adapter = getBluetoothAdapter();
        if (adapter == null) {
            call.reject("Bluetooth non supportato su questo dispositivo.");
            return;
        }
        if (!hasRequiredBluetoothPermissions()) {
            call.reject("PERMISSIONS_REQUIRED");
            return;
        }
        if (!adapter.isEnabled()) {
            call.reject("BLUETOOTH_DISABLED");
            return;
        }

        int durationMs = Math.max(2000, Math.min(10000, call.getInt("durationMs", 4000)));
        final Map<String, JSObject> found = new LinkedHashMap<>();

        // Include already paired/bonded nearby devices
        try {
            Set<BluetoothDevice> bonded = adapter.getBondedDevices();
            if (bonded != null) {
                for (BluetoothDevice dev : bonded) {
                    String addr = dev.getAddress();
                    if (addr == null) continue;
                    String name = dev.getName();
                    if (name == null || name.trim().isEmpty()) continue;
                    JSObject item = new JSObject();
                    item.put("id", addr);
                    item.put("name", name);
                    item.put("rssi", -52);
                    item.put("bonded", true);
                    found.put(addr, item);
                }
            }
        } catch (SecurityException ignored) {
            // Continue with BLE scan
        }

        BluetoothLeScanner scanner = adapter.getBluetoothLeScanner();
        if (scanner == null) {
            JSObject res = new JSObject();
            JSArray list = new JSArray();
            for (JSObject item : found.values()) list.put(item);
            res.put("devices", list);
            call.resolve(res);
            return;
        }

        final ScanCallback scanCallback = new ScanCallback() {
            @Override
            public void onScanResult(int callbackType, ScanResult result) {
                if (result == null || result.getDevice() == null) return;
                BluetoothDevice dev = result.getDevice();
                String addr = dev.getAddress();
                if (addr == null) return;
                String name = null;
                try {
                    name = dev.getName();
                } catch (SecurityException ignored) {}
                if ((name == null || name.trim().isEmpty()) && result.getScanRecord() != null) {
                    name = result.getScanRecord().getDeviceName();
                }
                if (name == null || name.trim().isEmpty()) {
                    // Only list named devices or strong close-range BLE devices
                    if (result.getRssi() < -72) return;
                    name = "Dispositivo BLE " + addr.substring(Math.max(0, addr.length() - 5));
                }
                JSObject item = new JSObject();
                item.put("id", addr);
                item.put("name", name);
                item.put("rssi", result.getRssi());
                item.put("bonded", false);
                found.put(addr, item);
            }
        };

        try {
            ScanSettings settings = new ScanSettings.Builder()
                .setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY)
                .build();
            scanner.startScan(null, settings, scanCallback);
        } catch (Exception e) {
            call.reject("Errore avvio scansione BLE: " + e.getMessage());
            return;
        }

        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            try {
                scanner.stopScan(scanCallback);
            } catch (Exception ignored) {}

            JSArray devicesArr = new JSArray();
            for (JSObject item : found.values()) {
                devicesArr.put(item);
            }
            JSObject resultObj = new JSObject();
            resultObj.put("devices", devicesArr);
            call.resolve(resultObj);
        }, durationMs);
    }
}
`;

fs.writeFileSync(path.join(javaPackageDir, 'TtcBluetoothPlugin.java'), ttcBluetoothPluginJava, 'utf8');
console.log('Generated native TtcBluetoothPlugin.java');

// 3. Patch MainActivity.java to register TtcBluetoothPlugin & enforce dark obsidian background
const mainActivityPath = path.join(javaPackageDir, 'MainActivity.java');
const mainActivityJava = `package com.taptochat.app;

import android.graphics.Color;
import android.os.Bundle;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TtcBluetoothPlugin.class);
        super.onCreate(savedInstanceState);

        // Enforce dark obsidian system bar canvas with white clock & battery icons
        getWindow().getDecorView().setBackgroundColor(Color.parseColor("#090B0E"));
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(
            getWindow(),
            getWindow().getDecorView()
        );
        if (controller != null) {
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        }
    }
}
`;
fs.writeFileSync(mainActivityPath, mainActivityJava, 'utf8');
console.log('Updated MainActivity.java with TtcBluetoothPlugin & dark status bar configuration');

// 4. Copy TTC app icons into Android mipmap resource folders
const icon512 = path.join(rootDir, 'public', 'pwa-512x512.png');
const icon192 = path.join(rootDir, 'public', 'pwa-192x192.png');
const iconMaskable = path.join(rootDir, 'public', 'pwa-maskable-512x512.png');

if (fs.existsSync(icon512) && fs.existsSync(androidResDir)) {
  const mipmapDirs = fs
    .readdirSync(androidResDir)
    .filter((entry) => entry.startsWith('mipmap-') && !entry.includes('anydpi'));

  for (const dirName of mipmapDirs) {
    const targetDir = path.join(androidResDir, dirName);
    const sourceLauncher = dirName.includes('mdpi') || dirName.includes('hdpi') ? icon192 : icon512;
    const sourceForeground = fs.existsSync(iconMaskable) ? iconMaskable : icon512;

    if (fs.existsSync(sourceLauncher)) {
      fs.copyFileSync(sourceLauncher, path.join(targetDir, 'ic_launcher.png'));
      fs.copyFileSync(sourceLauncher, path.join(targetDir, 'ic_launcher_round.png'));
    }
    if (fs.existsSync(sourceForeground)) {
      fs.copyFileSync(sourceForeground, path.join(targetDir, 'ic_launcher_foreground.png'));
    }
  }
  console.log(`Updated TTC launcher icons in ${mipmapDirs.length} mipmap folders`);
}

// 5. Configure obsidian dark adaptive icon background, splash colors, and status bar theme
const valuesDir = path.join(androidResDir, 'values');
if (fs.existsSync(valuesDir)) {
  const bgXmlPath = path.join(valuesDir, 'ic_launcher_background.xml');
  fs.writeFileSync(
    bgXmlPath,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#090B0E</color>\n</resources>\n`,
    'utf8'
  );

  const colorsXmlPath = path.join(valuesDir, 'colors.xml');
  if (fs.existsSync(colorsXmlPath)) {
    let colorsXml = fs.readFileSync(colorsXmlPath, 'utf8');
    colorsXml = colorsXml
      .replace(/<color name="colorPrimary">[^<]*<\/color>/, '<color name="colorPrimary">#090B0E</color>')
      .replace(/<color name="colorPrimaryDark">[^<]*<\/color>/, '<color name="colorPrimaryDark">#090B0E</color>')
      .replace(/<color name="colorAccent">[^<]*<\/color>/, '<color name="colorAccent">#00E5CC</color>');
    fs.writeFileSync(colorsXmlPath, colorsXml, 'utf8');
  }

  const stylesXmlPath = path.join(valuesDir, 'styles.xml');
  if (fs.existsSync(stylesXmlPath)) {
    let stylesXml = fs.readFileSync(stylesXmlPath, 'utf8');
    if (!stylesXml.includes('android:windowLightStatusBar')) {
      stylesXml = stylesXml.replace(
        '<item name="windowNoTitle">true</item>',
        `<item name="windowNoTitle">true</item>\n        <item name="android:windowBackground">#090B0E</item>\n        <item name="android:statusBarColor">#090B0E</item>\n        <item name="android:navigationBarColor">#090B0E</item>\n        <item name="android:windowLightStatusBar">false</item>`
      );
      fs.writeFileSync(stylesXmlPath, stylesXml, 'utf8');
    }
  }

  console.log('Configured Android obsidian & aqua splash theme colors and status bar styles');
}

// 6. Prepend Google's official Maven Central mirror before mavenCentral() to prevent 429 rate-limit failures in CI
const gradleFilesToPatch = [
  path.join(rootDir, 'android', 'build.gradle'),
  path.join(rootDir, 'node_modules', '@capacitor', 'android', 'capacitor', 'build.gradle'),
];
const googleMirrorUrl = 'https://maven-central.storage-download.googleapis.com/maven2/';

for (const gradlePath of gradleFilesToPatch) {
  if (!fs.existsSync(gradlePath)) continue;
  let content = fs.readFileSync(gradlePath, 'utf8');
  if (!content.includes(googleMirrorUrl)) {
    content = content.replace(
      /mavenCentral\(\)/g,
      `maven { url "${googleMirrorUrl}" }\n        mavenCentral()`
    );
    fs.writeFileSync(gradlePath, content, 'utf8');
    console.log(`Configured Google Maven Central mirror in ${path.relative(rootDir, gradlePath)}`);
  }
}

