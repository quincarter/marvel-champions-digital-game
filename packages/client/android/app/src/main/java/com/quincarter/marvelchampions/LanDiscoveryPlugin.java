package com.quincarter.marvelchampions;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.SocketException;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Asks the networks the phone is on for LAN games (issue #956): sends a short text to each one's broadcast address and
 * gathers what comes back. What is asked and what the answers mean is the page's business
 * (packages/sync-worker/src/lan-protocol.ts); this only carries the bytes, as the desktop app's src/lan.rs does.
 * `src/platform/lan.ts` calls it, after `LocalNetworkPlugin` has the player's leave where Android asks for it.
 */
@CapacitorPlugin(name = "LanDiscovery")
public class LanDiscoveryPlugin extends Plugin {

    /** The longest the page may have a probe wait for answers. */
    private static final int MAX_WAIT_MS = 5_000;
    /** Longer than any answer (`LAN_ANNOUNCEMENT_MAX`). */
    private static final int MAX_ANSWER_BYTES = 1024;
    private static final int MAX_ANSWERS = 64;

    /** Resolves `answers`: each text heard within `waitMs`, with the address it came from. */
    @PluginMethod
    public void probe(PluginCall call) {
        Integer port = call.getInt("port");
        String text = call.getString("text");
        int waitMs = Math.max(0, Math.min(call.getInt("waitMs", 1_000), MAX_WAIT_MS));
        if (port == null || port < 1 || port > 65_535 || text == null) {
            call.reject("port and text are needed");
            return;
        }
        new Thread(() -> {
            JSArray answers = new JSArray();
            // One socket for every network: its answers all come back to the same port.
            try (DatagramSocket socket = new DatagramSocket(null)) {
                socket.bind(new InetSocketAddress(0));
                socket.setBroadcast(true);
                byte[] question = text.getBytes(StandardCharsets.UTF_8);
                for (InetAddress broadcast : broadcastAddresses()) {
                    try {
                        socket.send(new DatagramPacket(question, question.length, broadcast, port));
                    } catch (IOException unreachable) {
                        // A network that can't be asked is left out.
                    }
                }
                listen(socket, System.nanoTime() + waitMs * 1_000_000L, answers);
            } catch (IOException | RuntimeException noNetwork) {
                // Nobody to ask: no answers. Some phones throw more than they say while they have no network at all.
            }
            call.resolve(new JSObject().put("answers", answers));
        }).start();
    }

    private static void listen(DatagramSocket socket, long until, JSArray answers) throws IOException {
        Set<String> seen = new HashSet<>();
        byte[] buffer = new byte[MAX_ANSWER_BYTES];
        while (answers.length() < MAX_ANSWERS) {
            long left = (until - System.nanoTime()) / 1_000_000L;
            if (left <= 0) return;
            socket.setSoTimeout((int) left);
            DatagramPacket packet = new DatagramPacket(buffer, buffer.length);
            try {
                socket.receive(packet);
            } catch (SocketTimeoutException done) {
                return;
            }
            String address = packet.getAddress().getHostAddress();
            String said = new String(packet.getData(), 0, packet.getLength(), StandardCharsets.UTF_8);
            if (seen.add(address + " " + said)) answers.put(new JSObject().put("address", address).put("text", said));
        }
    }

    private static List<InetAddress> broadcastAddresses() throws SocketException {
        List<InetAddress> addresses = new ArrayList<>();
        for (NetworkInterface network : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!network.isUp() || network.isLoopback()) continue;
            for (InterfaceAddress address : network.getInterfaceAddresses()) {
                // None for IPv6, and for a network of two such as a VPN or mobile data.
                if (address.getBroadcast() != null) addresses.add(address.getBroadcast());
            }
        }
        return addresses;
    }
}
