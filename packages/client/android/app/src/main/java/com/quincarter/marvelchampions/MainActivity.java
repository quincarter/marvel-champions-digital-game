package com.quincarter.marvelchampions;

import android.graphics.Color;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        OpenedFilePlugin.forgetReopened(this, savedInstanceState != null);
        // Local plugins register before the bridge starts.
        registerPlugin(ExternalBrowserPlugin.class);
        registerPlugin(PowerSavingPlugin.class);
        registerPlugin(DisplayRatePlugin.class);
        registerPlugin(DeviceHardwarePlugin.class);
        registerPlugin(BackGesturePlugin.class);
        registerPlugin(SaveFilePlugin.class);
        registerPlugin(OpenedFilePlugin.class);
        registerPlugin(LocalNetworkPlugin.class);
        registerPlugin(LanDiscoveryPlugin.class);
        registerPlugin(MediaPacksPlugin.class);
        super.onCreate(savedInstanceState);
        // The screen stays on while the game is in front; Android drops this by itself when it isn't.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // The window goes under the status and navigation bars on every Android version, not only where the system
        // insists on it (15 and up). Always the dark style, as `SystemBars` in capacitor.config.ts: the default one
        // follows the phone's theme and paints Android 8 and 9's navigation bar white under white buttons.
        SystemBarStyle bars = SystemBarStyle.dark(Color.TRANSPARENT);
        EdgeToEdge.enable(this, bars, bars);
        // After the bridge: it replaces the insets listener Capacitor's SystemBars set while loading.
        KeyboardOverlay.install(this);
    }
}
