package com.quincarter.marvelchampions;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;

/**
 * A replay file (.mcreplay) opened from Files, Drive or a message, by the intent filters in AndroidManifest.xml.
 *
 * The page never sees the file's content:// address: it asks which file is waiting (`pending`), hears of one opened
 * while the game runs (`opened`), and reads each once (`take`). The file waits here, not in the page, because the page
 * starts again to open it. `src/platform/opened-file.ts` calls it.
 */
@CapacitorPlugin(name = "OpenedFile")
public class OpenedFilePlugin extends Plugin {

    private Uri file;
    /** Names `file` to the page: another for each file opened, so an old one can't be asked for twice. */
    private String token;

    /**
     * Drops the file from an activity that Android is bringing back (`restored`, or from the recent apps list) with the
     * intent it first had: the player has watched that replay, and the right to read the file may be gone.
     */
    static void forgetReopened(Activity activity, boolean restored) {
        Intent intent = activity.getIntent();
        boolean fromRecents = intent != null && (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (fileOf(intent) != null && (restored || fromRecents)) activity.setIntent(new Intent(Intent.ACTION_MAIN));
    }

    private static Uri fileOf(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return null;
        Uri uri = intent.getData();
        return uri != null && ContentResolver.SCHEME_CONTENT.equals(uri.getScheme()) ? uri : null;
    }

    @Override
    public void load() {
        hold(fileOf(getActivity().getIntent()));
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        Uri opened = fileOf(intent);
        if (opened == null) return;
        // Not kept for a page that isn't listening yet: that page asks for `pending` as it starts.
        notifyListeners("opened", named(hold(opened)));
    }

    private synchronized String hold(Uri opened) {
        file = opened;
        token = opened == null ? null : Long.toString(System.currentTimeMillis());
        return token;
    }

    private synchronized Uri release(String asked) {
        if (token == null || !token.equals(asked)) return null;
        Uri held = file;
        hold(null);
        return held;
    }

    private static JSObject named(String token) {
        JSObject answer = new JSObject();
        if (token != null) answer.put("token", token);
        return answer;
    }

    @PluginMethod
    public void pending(PluginCall call) {
        synchronized (this) {
            call.resolve(named(token));
        }
    }

    @PluginMethod
    public void take(PluginCall call) {
        Uri held = release(call.getString("token"));
        if (held == null) {
            call.reject("That file is no longer waiting");
            return;
        }
        int maxBytes = call.getInt("maxBytes", 0);
        // A cloud provider downloads the file as it is read: off the plugin thread.
        new Thread(() -> {
            try {
                JSObject answer = new JSObject();
                answer.put("base64", Base64.encodeToString(read(held, maxBytes), Base64.NO_WRAP));
                call.resolve(answer);
            } catch (IOException | RuntimeException e) {
                // A provider may throw anything of its own, a SecurityException for a withdrawn permission included.
                call.reject("The file could not be read: " + e.getMessage());
            }
        }).start();
    }

    /** Reads the file, giving up past `maxBytes`: a provider need not say a file's size, or say it right. */
    private byte[] read(Uri uri, int maxBytes) throws IOException {
        try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
            if (in == null) throw new IOException("nothing to read");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[16384];
            for (int n = in.read(buffer); n != -1; n = in.read(buffer)) {
                if (out.size() + n > maxBytes) throw new IOException("too large");
                out.write(buffer, 0, n);
            }
            return out.toByteArray();
        }
    }
}
