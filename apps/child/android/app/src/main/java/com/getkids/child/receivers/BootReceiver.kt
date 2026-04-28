package com.getkids.child.receivers

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat
import com.getkids.child.services.MonitorForegroundService

/**
 * Re-launch the persistent foreground supervision service when the
 * device finishes booting (or when the app is upgraded). Keeps the
 * "GetKids is supervising" notification alive across reboots.
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED -> {
                ContextCompat.startForegroundService(
                    context,
                    Intent(context, MonitorForegroundService::class.java),
                )
            }
        }
    }
}
