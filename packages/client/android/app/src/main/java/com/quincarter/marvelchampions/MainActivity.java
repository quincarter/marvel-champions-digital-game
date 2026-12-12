package com.quincarter.marvelchampions;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Local plugins register before the bridge starts.
        registerPlugin(ExternalBrowserPlugin.class);
        registerPlugin(PowerSavingPlugin.class);
        registerPlugin(DisplayRatePlugin.class);
        registerPlugin(DeviceHardwarePlugin.class);
        registerPlugin(BackGesturePlugin.class);
        registerPlugin(SaveFilePlugin.class);
        super.onCreate(savedInstanceState);
        // The game draws under the status and navigation bars on every Android version, not only where the system
        // insists on it (15 and up), and keeps its controls clear of them by the safe area.
        EdgeToEdge.enable(this);
        // After the bridge: it replaces the insets listener Capacitor's SystemBars set while loading.
        KeyboardOverlay.install(this);
    }
}
