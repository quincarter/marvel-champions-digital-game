package com.quincarter.marvelchampions;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.List;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Media packs in native storage (issue #1486 spike): the Android side of `src/platform/native-media.ts`, the twin of the
 * desktop's `src-tauri/src/media_packs.rs`.
 *
 * Up to three packs download at once on background threads, straight to disk, resuming a cut-off download with a
 * Range request. Each is checked against its SHA-256, unpacked, and only then recorded as installed, so a pack is all
 * there or not listed. The page gets `progress` and `finished` events and never handles the bytes.
 *
 * The files go under the app's files folder, which Android never clears by itself, and the page reads them through
 * Capacitor's own `/_capacitor_file_/` route: the game's own origin, which WebGL needs.
 */
@CapacitorPlugin(name = "MediaPacks")
public class MediaPacksPlugin extends Plugin {

    private static final int PARALLEL = 3;
    private static final String INSTALLED = "installed.json";
    private static final Object LOCK = new Object();
    private final AtomicBoolean running = new AtomicBoolean(false);

    private File root() {
        // Under the files folder: Capacitor 9 serves `/_capacitor_file_/` only from there, the cache folder and shared
        // storage. Kept out of backups by the manifest's backup rules (to do: today only the spike says so).
        File dir = new File(getContext().getFilesDir(), "media");
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
        return dir;
    }

    private JSONArray readInstalled(File root) {
        File f = new File(root, INSTALLED);
        if (!f.exists()) return new JSONArray();
        try (InputStream in = new FileInputStream(f)) {
            byte[] bytes = new byte[(int) f.length()];
            int off = 0;
            while (off < bytes.length) {
                int n = in.read(bytes, off, bytes.length - off);
                if (n < 0) break;
                off += n;
            }
            return new JSONArray(new String(bytes, StandardCharsets.UTF_8));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private void writeInstalled(File root, JSONArray list) throws Exception {
        File tmp = new File(root, INSTALLED + ".tmp");
        try (OutputStream out = new FileOutputStream(tmp)) {
            out.write(list.toString().getBytes(StandardCharsets.UTF_8));
            out.flush();
        }
        if (!tmp.renameTo(new File(root, INSTALLED))) throw new Exception("could not save the pack list");
    }

    @PluginMethod
    public void state(PluginCall call) {
        File root = root();
        JSObject ret = new JSObject();
        ret.put("root", root.getAbsolutePath());
        synchronized (LOCK) {
            ret.put("installed", readInstalled(root));
        }
        ret.put("running", running.get());
        call.resolve(ret);
    }

    private static List<Object> toList(JSONArray a) {
        List<Object> out = new ArrayList<>();
        for (int i = 0; i < a.length(); i++) out.add(a.opt(i));
        return out;
    }

    @PluginMethod
    public void install(PluginCall call) {
        if (!running.compareAndSet(false, true)) {
            call.reject("already installing");
            return;
        }
        File root = root();
        JSONArray installed;
        synchronized (LOCK) {
            installed = readInstalled(root);
        }
        JSArray packs = call.getArray("packs");
        ConcurrentLinkedQueue<JSONObject> queue = new ConcurrentLinkedQueue<>();
        try {
            for (int i = 0; i < packs.length(); i++) {
                JSONObject pack = packs.getJSONObject(i);
                if (!isInstalled(installed, pack)) {
                    queue.add(pack);
                    emit(pack, "queued", 0, null);
                }
            }
        } catch (Exception e) {
            running.set(false);
            call.reject(e.getMessage());
            return;
        }
        AtomicInteger left = new AtomicInteger(PARALLEL);
        for (int t = 0; t < PARALLEL; t++) {
            Thread worker = new Thread(() -> {
                JSONObject pack;
                while ((pack = queue.poll()) != null) {
                    try {
                        installOne(root, pack);
                    } catch (Exception e) {
                        emit(pack, "failed", 0, String.valueOf(e.getMessage()));
                    }
                }
                if (left.decrementAndGet() == 0) {
                    running.set(false);
                    notifyListeners("finished", new JSObject());
                }
            }, "media-pack-" + t);
            worker.setPriority(Thread.MIN_PRIORITY);
            worker.start();
        }
        call.resolve();
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String name = call.getString("name", "");
        File root = root();
        try {
            synchronized (LOCK) {
                JSONArray list = readInstalled(root);
                JSONArray kept = new JSONArray();
                for (int i = 0; i < list.length(); i++) {
                    JSONObject p = list.getJSONObject(i);
                    if (!name.equals(p.optString("name"))) {
                        kept.put(p);
                        continue;
                    }
                    File dir = safeChild(root, p.getString("dir"));
                    JSONArray files = p.getJSONArray("files");
                    for (int j = 0; j < files.length(); j++) {
                        //noinspection ResultOfMethodCallIgnored
                        safeChild(dir, files.getString(j)).delete();
                    }
                }
                writeInstalled(root, kept);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    private static boolean isInstalled(JSONArray installed, JSONObject pack) {
        for (int i = 0; i < installed.length(); i++) {
            JSONObject p = installed.optJSONObject(i);
            if (p != null && p.optString("name").equals(pack.optString("name"))
                    && p.optString("sha256").equals(pack.optString("sha256"))) {
                return true;
            }
        }
        return false;
    }

    /** `rel` under `parent`, refusing anything that climbs out of it. */
    private static File safeChild(File parent, String rel) throws Exception {
        File child = new File(parent, rel);
        String base = parent.getCanonicalPath() + File.separator;
        if (!child.getCanonicalPath().startsWith(base)) throw new Exception("bad path " + rel);
        return child;
    }

    private void emit(JSONObject pack, String phase, long received, String error) {
        JSObject p = new JSObject();
        p.put("name", pack.optString("name"));
        p.put("phase", phase);
        p.put("received", received);
        p.put("total", pack.optLong("size"));
        if (error != null) p.put("error", error);
        notifyListeners("progress", p);
    }

    private static String hex(byte[] bytes) {
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) sb.append(String.format("%02x", b));
        return sb.toString();
    }

    private void installOne(File root, JSONObject pack) throws Exception {
        String sha = pack.getString("sha256").toLowerCase();
        long size = pack.getLong("size");
        File target = safeChild(root, pack.getString("dir"));
        File partialDir = new File(root, ".partial");
        //noinspection ResultOfMethodCallIgnored
        partialDir.mkdirs();
        File part = new File(partialDir, sha + ".zip");

        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] buf = new byte[1 << 16];
        long have = 0;
        if (part.exists()) {
            if (part.length() > size) {
                //noinspection ResultOfMethodCallIgnored
                part.delete();
            } else {
                try (InputStream in = new FileInputStream(part)) {
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        digest.update(buf, 0, n);
                        have += n;
                    }
                }
            }
        }

        if (have < size) {
            HttpURLConnection conn = (HttpURLConnection) new URL(pack.getString("url")).openConnection();
            conn.setInstanceFollowRedirects(true);
            conn.setConnectTimeout(20000);
            conn.setReadTimeout(30000);
            if (have > 0) conn.setRequestProperty("Range", "bytes=" + have + "-");
            int status = conn.getResponseCode();
            if (status / 100 != 2) throw new Exception("HTTP " + status);
            if (have > 0 && status != 206) {
                digest.reset();
                have = 0;
            }
            try (InputStream in = conn.getInputStream(); RandomAccessFile out = new RandomAccessFile(part, "rw")) {
                out.setLength(have);
                out.seek(have);
                long last = System.currentTimeMillis();
                emit(pack, "download", have, null);
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    digest.update(buf, 0, n);
                    have += n;
                    long now = System.currentTimeMillis();
                    if (now - last > 250) {
                        last = now;
                        emit(pack, "download", have, null);
                    }
                }
            } finally {
                conn.disconnect();
            }
        }

        emit(pack, "verify", have, null);
        String got = hex(digest.digest());
        if (!got.equals(sha)) {
            //noinspection ResultOfMethodCallIgnored
            part.delete();
            throw new Exception("checksum mismatch (" + got + ")");
        }

        emit(pack, "unpack", have, null);
        JSONArray files = new JSONArray();
        try (ZipFile zip = new ZipFile(part)) {
            Enumeration<? extends ZipEntry> entries = zip.entries();
            while (entries.hasMoreElements()) {
                ZipEntry entry = entries.nextElement();
                if (entry.isDirectory()) continue;
                File out = safeChild(target, entry.getName());
                //noinspection ResultOfMethodCallIgnored
                out.getParentFile().mkdirs();
                File tmp = new File(out.getPath() + ".mcpart");
                try (InputStream in = zip.getInputStream(entry); OutputStream o = new FileOutputStream(tmp)) {
                    int n;
                    while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
                }
                if (!tmp.renameTo(out)) throw new Exception("could not place " + entry.getName());
                files.put(entry.getName());
            }
        }

        synchronized (LOCK) {
            JSONArray list = readInstalled(root);
            JSONArray kept = new JSONArray();
            for (int i = 0; i < list.length(); i++) {
                JSONObject p = list.getJSONObject(i);
                if (!pack.getString("name").equals(p.optString("name"))) kept.put(p);
            }
            JSONObject record = new JSONObject();
            record.put("name", pack.getString("name"));
            record.put("sha256", sha);
            record.put("dir", pack.getString("dir"));
            record.put("bytes", size);
            record.put("files", files);
            kept.put(record);
            writeInstalled(root, kept);
        }
        //noinspection ResultOfMethodCallIgnored
        part.delete();
        emit(pack, "done", have, null);
    }
}
