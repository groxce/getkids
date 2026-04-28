package com.getkids.child

import android.os.Bundle
import com.getcapacitor.BridgeActivity
import com.getkids.child.plugins.AccessibilityBridgePlugin
import com.getkids.child.plugins.DeviceAdminBridgePlugin
import com.getkids.child.plugins.ForegroundServicePlugin
import com.getkids.child.plugins.LocationBridgePlugin
import com.getkids.child.plugins.NotificationBridgePlugin
import com.getkids.child.plugins.VpnFilterBridgePlugin

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        // Register all custom GetKids plugins before super.onCreate so the
        // BridgeActivity wires them into the WebView at startup.
        registerPlugin(AccessibilityBridgePlugin::class.java)
        registerPlugin(DeviceAdminBridgePlugin::class.java)
        registerPlugin(LocationBridgePlugin::class.java)
        registerPlugin(NotificationBridgePlugin::class.java)
        registerPlugin(VpnFilterBridgePlugin::class.java)
        registerPlugin(ForegroundServicePlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
