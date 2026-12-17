package com.quincarter.marvelchampions;

import android.content.Context;
import android.net.ConnectivityManager;
import android.os.StatFs;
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
import java.util.HashSet;
import java.util.Enumeration;
import java.util.Set;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Media packs in native storage (#1486): the Android side of `src/platform/native-media.ts`, the twin of the
 * desktop's `src-tauri/src/media_packs.rs`.
 *
 * Up to three packs download at once on background threads, straight to disk, resuming a cut-off download with a
 * Range request. Each is checked against its SHA-256, unpacked, and only then recorded as installed, so a pack is all
 * there or not listed. A failed pack is tried again after a pause ({@link #RETRIES}), each try resuming where the last
 * stopped. `cancel` stops every download and keeps what arrived; `install({ wifiOnly: true })` stops by itself when the
 * connection turns metered (mobile data), failing the rest with {@link #METERED}. The page gets `progress` and
 * `finished` events and never handles the bytes.
 *
 * The files go under the app's files folder, which Android never clears by itself, and the page reads them through
 * Capacitor's own `/_capacitor_file_/` route: the game's own origin, which WebGL needs.
 */
@CapacitorPlugin(name = "MediaPacks")
public class MediaPacksPlugin extends Plugin {

    private static final int PARALLEL = 3;
    private static final String INSTALLED = "installed.json";
    private static final Object LOCK = new Object();
    /** Tries after the first, after 2, 4 and 8 seconds. */
    private static final int RETRIES = 3;
    static final String CANCELLED = "cancelled";
    static final String METERED = "metered";
    /** The only place packs come from: the content repo's releases (`assets/manifest.json` `repo`). */
    static final String RELEASES = "https://github.com/quincarter/marvel-champions-content/releases/download/";
    // Static, like LOCK: the worker threads outlive the activity, and a plugin made for a reopened activity in the same
    // process must see the install still running.
    private static final AtomicBoolean running = new AtomicBoolean(false);
    private static final AtomicBoolean cancel = new AtomicBoolean(false);
    private static volatile boolean wifiOnly = false;
    /** The plugin of the activity now open: the workers report through it, so a reopened page hears them. */
    private static volatile MediaPacksPlugin current;

    @Override
    public void load() {
        current = this;
    }

    /** Sends an event to the page now open. */
    private void send(String event, JSObject data) {
        MediaPacksPlugin to = current != null ? current : this;
        to.notifyListeners(event, data);
    }

    private File root() {
        // Under the files folder: Capacitor 9 serves `/_capacitor_file_/` only from there, the cache folder and shared
        // storage. Kept out of backups by res/xml/backup_rules.xml and data_extraction_rules.xml: Auto Backup skips an
        // app whose data passes 25 MB, saves and all.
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
        ret.put("freeBytes", new StatFs(root.getAbsolutePath()).getAvailableBytes());
        ret.put("metered", metered());
        call.resolve(ret);
    }

    private boolean metered() {
        ConnectivityManager cm = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
        // No network at all is not mobile data: a short drop while the phone changes access points is left to the
        // download's own retries, rather than stopping a Wi-Fi-only install as metered.
        return cm != null && cm.getActiveNetwork() != null && cm.isActiveNetworkMetered();
    }

    /** Why downloads should stop now, or null. */
    private String stopReason() {
        if (cancel.get()) return CANCELLED;
        if (wifiOnly && metered()) return METERED;
        return null;
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        cancel.set(true);
        call.resolve();
    }

    @PluginMethod
    public void install(PluginCall call) {
        if (!running.compareAndSet(false, true)) {
            call.reject("already installing");
            return;
        }
        cancel.set(false);
        wifiOnly = Boolean.TRUE.equals(call.getBoolean("wifiOnly", false));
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
                if (!pack.getString("url").startsWith(RELEASES)) {
                    running.set(false);
                    call.reject("not a media release: " + pack.getString("url"));
                    return;
                }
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
        // Partial downloads of versions no longer asked for (the manifest moved on) would stay forever.
        Set<String> wanted = new HashSet<>();
        for (JSONObject pack : queue) wanted.add(pack.optString("sha256") + ".zip");
        File[] partials = new File(root, ".partial").listFiles();
        for (int i = 0; partials != null && i < partials.length; i++) {
            //noinspection ResultOfMethodCallIgnored
            if (!wanted.contains(partials[i].getName())) partials[i].delete();
        }
        AtomicInteger left = new AtomicInteger(PARALLEL);
        for (int t = 0; t < PARALLEL; t++) {
            Thread worker = new Thread(() -> {
                JSONObject pack;
                while ((pack = queue.poll()) != null) {
                    String stop = stopReason();
                    if (stop != null) {
                        emit(pack, "failed", 0, stop);
                        continue;
                    }
                    for (int attempt = 0; ; attempt++) {
                        try {
                            installOne(root, pack);
                            break;
                        } catch (Exception e) {
                            String error = String.valueOf(e.getMessage());
                            boolean stopped = CANCELLED.equals(error) || METERED.equals(error) || stopReason() != null;
                            if (stopped || attempt >= RETRIES) {
                                emit(pack, "failed", 0, stopped && stopReason() != null ? stopReason() : error);
                                break;
                            }
                            emit(pack, "retry", 0, error);
                            try {
                                long until = System.currentTimeMillis() + (2000L << attempt);
                                while (System.currentTimeMillis() < until && stopReason() == null) Thread.sleep(250);
                            } catch (InterruptedException ie) {
                                Thread.currentThread().interrupt();
                                emit(pack, "failed", 0, CANCELLED);
                                break;
                            }
                            String after = stopReason();
                            if (after != null) {
                                emit(pack, "failed", 0, after);
                                break;
                            }
                        }
                    }
                }
                if (left.decrementAndGet() == 0) {
                    running.set(false);
                    send("finished", new JSObject());
                }
            }, "media-pack-" + t);
            worker.setPriority(Thread.MIN_PRIORITY);
            worker.start();
        }
        call.resolve();
    }

    @PluginMethod
    public void remove(PluginCall call) {
        if (running.get()) {
            call.reject("installing");
            return;
        }
        String name = call.getString("name", "");
        File root = root();
        try {
            synchronized (LOCK) {
                JSONArray list = readInstalled(root);
                JSONArray kept = new JSONArray();
                JSONObject gone = null;
                for (int i = 0; i < list.length(); i++) {
                    JSONObject p = list.getJSONObject(i);
                    if (name.equals(p.optString("name"))) gone = p;
                    else kept.put(p);
                }
                writeInstalled(root, kept);
                if (gone != null) removeFiles(root, gone, filesOf(root, kept));
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /** Every file the packs in `list` hold, as canonical paths: several packs unpack into one folder. */
    private static Set<String> filesOf(File root, JSONArray list) throws Exception {
        Set<String> out = new HashSet<>();
        for (int i = 0; i < list.length(); i++) {
            JSONObject p = list.getJSONObject(i);
            File dir = safeChild(root, p.getString("dir"));
            JSONArray files = p.optJSONArray("files");
            for (int j = 0; files != null && j < files.length(); j++) {
                out.add(safeChild(dir, files.getString(j)).getCanonicalPath());
            }
        }
        return out;
    }

    /** Deletes `pack`'s files, except any in `keep`. */
    private static void removeFiles(File root, JSONObject pack, Set<String> keep) throws Exception {
        File dir = safeChild(root, pack.getString("dir"));
        JSONArray files = pack.optJSONArray("files");
        for (int j = 0; files != null && j < files.length(); j++) {
            File f = safeChild(dir, files.getString(j));
            //noinspection ResultOfMethodCallIgnored
            if (!keep.contains(f.getCanonicalPath())) f.delete();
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
        send("progress", p);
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
                        String stop = stopReason();
                        if (stop != null) throw new Exception(stop);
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
            JSONObject old = null;
            for (int i = 0; i < list.length(); i++) {
                JSONObject p = list.getJSONObject(i);
                if (pack.getString("name").equals(p.optString("name"))) old = p;
                else kept.put(p);
            }
            JSONObject record = new JSONObject();
            record.put("name", pack.getString("name"));
            record.put("sha256", sha);
            record.put("dir", pack.getString("dir"));
            record.put("bytes", size);
            record.put("files", files);
            kept.put(record);
            writeInstalled(root, kept);
            // A new version of the pack: the files the old one had and this one dropped go, unless a pack holds them.
            if (old != null) removeFiles(root, old, filesOf(root, kept));
        }
        //noinspection ResultOfMethodCallIgnored
        part.delete();
        emit(pack, "done", have, null);
    }
}
