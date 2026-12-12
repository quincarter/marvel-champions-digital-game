package com.quincarter.marvelchampions;

import android.Manifest;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.RouteInfo;
import android.os.Build;
import androidx.annotation.RequiresApi;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Locale;

/**
 * Asks for Android 17's local network permission before the game reaches a room server on the player's own network
 * (docs/self-hosted-room-server.md).
 *
 * From Android 17 an app that targets it can't connect to a device on the same network, the WebView included, until the
 * player allows it: a connection only times out. The page can't tell, because a name like rooms.example.com may lead to
 * a home address. So this looks the name up and asks only when it does; a server on the internet never brings up the
 * question. `src/platform/local-network.ts` calls it.
 */
@CapacitorPlugin(
    name = "LocalNetwork",
    permissions = @Permission(alias = LocalNetworkPlugin.ALIAS, strings = { Manifest.permission.ACCESS_LOCAL_NETWORK })
)
public class LocalNetworkPlugin extends Plugin {

    static final String ALIAS = "localNetwork";

    /**
     * Resolves `allowed`: whether the game may connect to `host`, once the player has answered if they had to. With `prompt`
     * false the player is not asked, and it says how things stand.
     */
    @PluginMethod
    public void allow(PluginCall call) {
        String host = call.getString("host");
        if (host == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.CINNAMON_BUN || granted()) {
            answer(call, true);
            return;
        }
        // A name lookup may wait on the network: not on the thread every plugin call shares.
        new Thread(() -> {
            if (!isLocal(host)) answer(call, true);
            else if (Boolean.FALSE.equals(call.getBoolean("prompt", true))) answer(call, false);
            else requestPermissionForAlias(ALIAS, call, "answered");
        }).start();
    }

    @PermissionCallback
    private void answered(PluginCall call) {
        if (call != null) answer(call, granted());
    }

    private boolean granted() {
        return getPermissionState(ALIAS) == PermissionState.GRANTED;
    }

    private void answer(PluginCall call, boolean allowed) {
        call.resolve(new JSObject().put("allowed", allowed));
    }

    @RequiresApi(Build.VERSION_CODES.CINNAMON_BUN)
    private boolean isLocal(String host) {
        // Looking up a .local name needs the permission itself.
        if (host.toLowerCase(Locale.ROOT).endsWith(".local")) return true;
        try {
            for (InetAddress address : InetAddress.getAllByName(host)) {
                if (isPrivate(address) || isOnThisNetwork(address)) return true;
            }
        } catch (UnknownHostException notFound) {
            // The connection fails the same way and says so.
        }
        return false;
    }

    private static boolean isPrivate(InetAddress address) {
        if (address.isLoopbackAddress()) return false;
        if (address.isSiteLocalAddress() || address.isLinkLocalAddress()) return true;
        byte[] bytes = address.getAddress();
        // 100.64.0.0/10 (shared addresses, as VPNs like Tailscale give out) and fc00::/7 (private IPv6).
        if (bytes.length == 4) return (bytes[0] & 0xff) == 100 && (bytes[1] & 0xc0) == 64;
        return (bytes[0] & 0xfe) == 0xfc;
    }

    /**
     * A home server may have a public IPv6 address and still be reached directly, with no router in between. Every network
     * the phone is on is looked at, since a VPN in front of the Wi-Fi may carry only some of the traffic. The VPN's own routes
     * don't count: they have no gateway either and may cover the whole internet.
     */
    @RequiresApi(Build.VERSION_CODES.CINNAMON_BUN)
    @SuppressWarnings("deprecation") // getAllNetworks: its replacement is a callback, for an app that follows changes.
    private boolean isOnThisNetwork(InetAddress address) {
        ConnectivityManager connectivity = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
        if (connectivity == null) return false;
        for (Network network : connectivity.getAllNetworks()) {
            LinkProperties link = connectivity.getLinkProperties(network);
            NetworkCapabilities kind = connectivity.getNetworkCapabilities(network);
            if (link == null || kind == null || kind.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) continue;
            if (!kind.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) && !kind.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) {
                continue;
            }
            for (RouteInfo route : link.getRoutes()) {
                if (!route.isDefaultRoute() && !route.hasGateway() && route.matches(address)) return true;
            }
        }
        return false;
    }
}
