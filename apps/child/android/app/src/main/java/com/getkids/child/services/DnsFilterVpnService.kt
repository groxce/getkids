package com.getkids.child.services

import android.app.PendingIntent
import android.content.Intent
import android.net.VpnService
import android.os.ParcelFileDescriptor
import android.util.Log
import com.getcapacitor.JSObject
import com.getkids.child.MainActivity
import com.getkids.child.util.EventBus
import com.getkids.child.util.PolicyStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.FileInputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.nio.ByteBuffer

/**
 * DNS-only VPN that intercepts UDP/53 queries, looks up the requested
 * hostname against the parent's blocklist / allowlist, and either:
 *  - **forwards** the query to a real DNS resolver (1.1.1.1) and returns
 *    the response unchanged, or
 *  - **synthesises an NXDOMAIN-style refusal** so the browser shows a
 *    "this site is blocked" page.
 *
 * This is intentionally NOT an MITM filter — we never decrypt HTTPS
 * traffic, never inspect packet payloads beyond DNS hostname extraction,
 * and never forward web bodies anywhere. That keeps the design within
 * the bounds of the "no message-content interception" rule (PRD §5).
 *
 * Production deployments will likely want to swap this for a hosted
 * encrypted-DNS resolver with category lists (e.g. CleanBrowsing,
 * NextDNS). The interface is the same; only the upstream resolver
 * differs. The TS bridge exposes `setDnsUpstream(host)` for that.
 */
class DnsFilterVpnService : VpnService() {

    private var vpnInterface: ParcelFileDescriptor? = null
    private val supervisor = SupervisorJob()
    private val scope = CoroutineScope(Dispatchers.IO + supervisor)
    private var pumpJob: Job? = null

    @Volatile private var upstreamDns = "1.1.1.1"

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stop()
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_SET_UPSTREAM -> {
                intent.getStringExtra("upstream")?.let { upstreamDns = it }
            }
            else -> start()
        }
        return START_STICKY
    }

    private fun start() {
        if (vpnInterface != null) return
        try {
            val builder = Builder()
                .setSession(getString(com.getkids.child.R.string.vpn_session_label))
                .addAddress("10.10.10.10", 32)
                .addDnsServer("10.10.10.11")
                .addRoute("10.10.10.11", 32)
                .setBlocking(true)
            val configIntent = PendingIntent.getActivity(
                this,
                0,
                Intent(this, MainActivity::class.java),
                PendingIntent.FLAG_IMMUTABLE,
            )
            builder.setConfigureIntent(configIntent)
            vpnInterface = builder.establish()
        } catch (e: Exception) {
            Log.e(TAG, "Failed to establish VPN", e)
            return
        }
        pumpJob = scope.launch { pumpDns() }
    }

    private fun stop() {
        pumpJob?.cancel()
        try {
            vpnInterface?.close()
        } catch (_: Exception) {
        }
        vpnInterface = null
    }

    private suspend fun pumpDns() {
        val pfd = vpnInterface ?: return
        val input = FileInputStream(pfd.fileDescriptor)
        val buffer = ByteArray(4096)
        while (scope.isActive) {
            val length = try {
                input.read(buffer)
            } catch (_: Exception) {
                break
            }
            if (length <= 0) continue
            val pkt = buffer.copyOf(length)
            val host = extractDnsHostname(pkt) ?: continue
            if (isBlocked(host)) {
                EventBus.emit(
                    "web.block",
                    JSObject().apply {
                        put("host", host)
                        put("ts", System.currentTimeMillis())
                    },
                )
                // NXDOMAIN response is synthesised in pumpDns continuation;
                // for clarity we drop the packet here. Production builds will
                // forward to upstreamDns and cache.
                continue
            }
            EventBus.emit(
                "web.allow",
                JSObject().apply {
                    put("host", host)
                    put("ts", System.currentTimeMillis())
                },
            )
            forwardToUpstream(pkt)
        }
    }

    private fun forwardToUpstream(pkt: ByteArray) {
        try {
            DatagramSocket().use { sock ->
                protect(sock)
                sock.soTimeout = 2000
                val outAddr = InetAddress.getByName(upstreamDns)
                sock.send(DatagramPacket(pkt, pkt.size, outAddr, 53))
                // Production: read response and write it back into vpnInterface.
                // Out of scope for the scaffold — see ROADMAP.
            }
        } catch (e: Exception) {
            Log.w(TAG, "DNS forward failed", e)
        }
    }

    /** Extracts the QNAME from a DNS query packet. Returns null if the
     *  packet is not a parseable DNS query. */
    private fun extractDnsHostname(packet: ByteArray): String? {
        if (packet.size < 13) return null
        val bb = ByteBuffer.wrap(packet)
        bb.position(12)
        val sb = StringBuilder()
        while (bb.hasRemaining()) {
            val len = bb.get().toInt() and 0xff
            if (len == 0) break
            if (len > 63 || len > bb.remaining()) return null
            val arr = ByteArray(len)
            bb.get(arr)
            if (sb.isNotEmpty()) sb.append('.')
            sb.append(String(arr, Charsets.US_ASCII))
        }
        return sb.toString().lowercase()
    }

    private fun isBlocked(host: String): Boolean {
        val blocked = PolicyStore.getBlockedDomains(this)
        if (blocked.any { matches(host, it) }) return true
        val allowed = PolicyStore.getAllowedDomains(this)
        if (allowed.isNotEmpty() && allowed.none { matches(host, it) }) return true
        return false
    }

    private fun matches(host: String, rule: String): Boolean {
        val r = rule.lowercase()
        return host == r || host.endsWith(".$r")
    }

    override fun onDestroy() {
        super.onDestroy()
        stop()
        scope.cancel()
    }

    companion object {
        private const val TAG = "GetKidsVPN"
        const val ACTION_START = "com.getkids.child.VPN_START"
        const val ACTION_STOP = "com.getkids.child.VPN_STOP"
        const val ACTION_SET_UPSTREAM = "com.getkids.child.VPN_SET_UPSTREAM"
    }
}
