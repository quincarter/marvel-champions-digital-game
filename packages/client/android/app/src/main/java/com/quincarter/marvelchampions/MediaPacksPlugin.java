package com.quincarter.marvelchampions;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.util.Log;
import android.net.ConnectivityManager;
import android.net.Uri;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.os.StatFs;
import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Enumeration;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Pattern;
import java.util.zip.CRC32;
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
 * While an install runs, {@link MediaDownloadService} holds the app in the foreground with a progress notification, so
 * switching apps during a 1 GB first-launch download does not freeze the workers.
 *
 * The files go under the app's files folder, which Android never clears by itself, and the page reads them through
 * Capacitor's own `/_capacitor_file_/` route: the game's own origin, which WebGL needs.
 */
@CapacitorPlugin(
    name = "MediaPacks",
    permissions = @Permission(alias = MediaPacksPlugin.NOTIFY, strings = { Manifest.permission.POST_NOTIFICATIONS })
)
public class MediaPacksPlugin extends Plugin {

    private static final int PARALLEL = 3;
    private static final String INSTALLED = "installed.json";
    private static final Object LOCK = new Object();
    /**
     * The files packs still unpacking will write (canonical paths, counted: two packs may write one file), guarded by
     * {@link #LOCK}. A pack joins installed.json only once unpacked, so a pack update removing its old version's files
     * keeps these too: a card a manifest update moved to another pack unpacking alongside must not be deleted after
     * that pack wrote it.
     */
    private static final Map<String, Integer> CLAIMED = new HashMap<>();
    /** Tries after the first, after 2, 4 and 8 seconds. */
    private static final int RETRIES = 3;
    static final String CANCELLED = "cancelled";
    static final String METERED = "metered";
    /** The only place packs come from: the content repo's releases (`assets/manifest.json` `repo`). */
    static final String RELEASES = "https://github.com/quincarter/marvel-champions-content/releases/download/";
    /** A SHA-256 in hex. It names the partial file, so nothing else may pass. */
    static final Pattern SHA256 = Pattern.compile("[0-9a-fA-F]{64}");
    /**
     * A partial download no install asked for in this long is a version that went away; a younger one is a pack the
     * player stopped and will ask for again, so it stays to resume. The desktop shell uses the same rule.
     */
    static final long STALE_PARTIAL_MS = 7L * 24 * 60 * 60 * 1000;
    // Static, like LOCK: the worker threads outlive the activity, and a plugin made for a reopened activity in the same
    // process must see the install still running.
    private static final AtomicBoolean running = new AtomicBoolean(false);
    /** What runs is a check: it downloads nothing. */
    private static final AtomicBoolean checking = new AtomicBoolean(false);
    private static final AtomicBoolean cancel = new AtomicBoolean(false);
    private static volatile boolean wifiOnly = false;
    /** The plugin of the activity now open: the workers report through it, so a reopened page hears them. */
    private static volatile MediaPacksPlugin current;
    /** The install's bytes, for the notification's progress: every queued pack's size, and what each has so far. */
    private static volatile long totalBytes = 0;
    private static final Map<String, Long> received = new ConcurrentHashMap<>();
    private static boolean askedToNotify = false;

    /** Stops every download, keeping what arrived: the page's Cancel, or the notification's. */
    static void cancelAll() {
        cancel.set(true);
        // A stalled read only returns at its timeout: closing the connections ends it now.
        for (HttpURLConnection conn : OPEN) conn.disconnect();
    }

    /** The downloads' open connections, closed by {@link #cancelAll()}. */
    private static final Set<HttpURLConnection> OPEN = ConcurrentHashMap.newKeySet();

    static boolean isRunning() {
        return running.get();
    }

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

    static JSONArray readInstalled(File root) {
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

    private static void writeInstalled(File root, JSONArray list) throws Exception {
        File tmp = new File(root, INSTALLED + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(list.toString().getBytes(StandardCharsets.UTF_8));
            out.flush();
            out.getFD().sync();
        }
        // Replaces the old list in one step (a plain rename refuses an existing file on some file systems).
        java.nio.file.Files.move(tmp.toPath(), new File(root, INSTALLED).toPath(),
                java.nio.file.StandardCopyOption.REPLACE_EXISTING, java.nio.file.StandardCopyOption.ATOMIC_MOVE);
    }

    @PluginMethod
    public void state(PluginCall call) {
        // Off Capacitor's one plugin thread: it may wait on the lock an install holds while it records a pack.
        new Thread(() -> readState(call), "media-state").start();
    }

    private void readState(PluginCall call) {
        File root = root();
        JSObject ret = new JSObject();
        ret.put("root", root.getAbsolutePath());
        synchronized (LOCK) {
            ret.put("installed", readInstalled(root));
        }
        ret.put("running", running.get());
        ret.put("checking", checking.get());
        ret.put("freeBytes", new StatFs(root.getAbsolutePath()).getAvailableBytes());
        ret.put("metered", metered());
        JSObject partials = new JSObject();
        for (Map.Entry<String, Long> partial : partialBytes(new File(root, ".partial")).entrySet()) {
            partials.put(partial.getKey(), partial.getValue());
        }
        ret.put("partials", partials);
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
        cancelAll();
        call.resolve();
    }

    /** The all-media file the player last chose ({@link #pick}). Kept here, so the page never names a file to read. */
    private static volatile Uri picked;
    /** The run under way reads its packs from {@link #picked}, not the network. */
    private static volatile Uri source;

    /**
     * Settings > Downloaded media > Add from a file (#1621): the system's file picker, for an all-media file
     * ({@link AllMediaFile}). Answers `packs`, the checksums of the packs in the chosen file (none for any other file),
     * or null when the player closed the picker. `install({ fromFile: true })` then reads the packs from it.
     */
    @PluginMethod
    public void pick(PluginCall call) {
        // Any type: Android knows no type for the file's own extension, and would grey it out under a narrower one.
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        try {
            startActivityForResult(call, intent, "filePicked");
        } catch (ActivityNotFoundException e) {
            call.reject("This device has no file picker");
        }
    }

    @ActivityCallback
    private void filePicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getData() == null ? null : result.getData().getData();
        JSObject ret = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            ret.put("packs", JSONObject.NULL);
            call.resolve(ret);
            return;
        }
        new Thread(() -> {
            JSArray packs = new JSArray();
            try (ParcelFileDescriptor fd = openPicked(uri); FileInputStream in = new FileInputStream(fd.getFileDescriptor())) {
                for (String sha : AllMediaFile.packs(in.getChannel()).keySet()) packs.put(sha);
            } catch (Exception e) {
                // A file that can't be read (one still in the cloud can't be searched) is answered as holding no packs.
                Log.w("MediaPacks", "could not read the chosen file", e);
            }
            picked = uri;
            ret.put("packs", packs);
            call.resolve(ret);
        }, "media-pick").start();
    }

    private ParcelFileDescriptor openPicked(Uri uri) throws Exception {
        ParcelFileDescriptor fd = getContext().getContentResolver().openFileDescriptor(uri, "r");
        if (fd == null) throw new Exception("the chosen file could not be opened");
        return fd;
    }

    /** Copies the pack's zip out of the all-media file `from` to `part`, where a download would have put it. */
    private void copyFromFile(Uri from, JSONObject pack, String sha, long size, File part) throws Exception {
        try (ParcelFileDescriptor fd = openPicked(from);
             FileInputStream in = new FileInputStream(fd.getFileDescriptor());
             FileOutputStream out = new FileOutputStream(part)) {
            FileChannel file = in.getChannel();
            AllMediaFile.Entry entry = AllMediaFile.packs(file).get(sha);
            if (entry == null) throw new Exception(NOT_IN_FILE + ": " + pack.optString("name"));
            if (entry.size != size) {
                throw new Exception(SIZE_MISMATCH + " (" + entry.size + " bytes, expected " + size + ")");
            }
            ByteBuffer buf = ByteBuffer.allocate(1 << 16);
            long have = 0;
            long last = 0;
            while (have < size) {
                long now = System.currentTimeMillis();
                if (now - last > 250) {
                    last = now;
                    emit(pack, "download", have, null);
                    String stop = stopReason();
                    if (stop != null) throw new Exception(stop);
                }
                buf.clear();
                buf.limit((int) Math.min(buf.capacity(), size - have));
                int n = file.read(buf, entry.offset + have);
                if (n <= 0) throw new Exception("the file ends early");
                out.write(buf.array(), 0, n);
                have += n;
            }
        }
    }

    static final String NOTIFY = "notifications";

    /**
     * Android 13+ shows the download's notification only with the player's leave: asked once a run, before the first
     * install, which starts whatever the answer. Refused, the download still runs in the foreground service, without a
     * notification to see.
     */
    @PluginMethod
    public void install(PluginCall call) {
        if (!askedToNotify && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && getPermissionState(NOTIFY) != PermissionState.GRANTED) {
            askedToNotify = true;
            requestPermissionForAlias(NOTIFY, call, "notifyAnswered");
            return;
        }
        startInstall(call);
    }

    @PermissionCallback
    private void notifyAnswered(PluginCall call) {
        if (call != null) startInstall(call);
    }

    private void startInstall(PluginCall call) {
        if (!running.compareAndSet(false, true)) {
            call.reject("already installing");
            return;
        }
        source = Boolean.TRUE.equals(call.getBoolean("fromFile", false)) ? picked : null;
        if (source == null && Boolean.TRUE.equals(call.getBoolean("fromFile", false))) {
            running.set(false);
            call.reject("no file chosen");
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
            // Every pack is checked before any starts.
            for (int i = 0; i < packs.length(); i++) {
                JSONObject pack = packs.getJSONObject(i);
                if (!fromReleases(pack.getString("url"))) {
                    running.set(false);
                    call.reject("not a media release: " + pack.getString("url"));
                    return;
                }
                if (!SHA256.matcher(pack.optString("sha256")).matches()) {
                    running.set(false);
                    call.reject("bad checksum for " + pack.optString("name") + ": " + pack.optString("sha256"));
                    return;
                }
            }
            for (int i = 0; i < packs.length(); i++) {
                JSONObject pack = packs.getJSONObject(i);
                if (!isInstalled(installed, pack)) queue.add(pack);
            }
        } catch (Exception e) {
            running.set(false);
            call.reject(e.getMessage());
            return;
        }
        received.clear();
        long total = 0;
        // What is on disk already counts from the start; a run that reads a file starts each pack over.
        Map<String, Long> onDisk = source == null ? partialBytes(new File(root, ".partial")) : new HashMap<>();
        for (JSONObject pack : queue) {
            long size = pack.optLong("size");
            Long have = onDisk.get(pack.optString("sha256").toLowerCase());
            total += size;
            if (have != null) received.put(pack.optString("name"), Math.min(size, have));
            emit(pack, "queued", have == null ? 0 : Math.min(size, have), null);
        }
        totalBytes = total;
        // Partial downloads of versions no longer asked for (the manifest moved on) would stay forever; a pack the
        // player stopped and left out of this install is kept, to resume.
        Set<String> wanted = new HashSet<>();
        for (JSONObject pack : queue) wanted.add(pack.optString("sha256").toLowerCase() + ".zip");
        prunePartials(new File(root, ".partial"), wanted, System.currentTimeMillis(), STALE_PARTIAL_MS);
        if (!queue.isEmpty()) {
            try {
                MediaDownloadService.start(getContext());
            } catch (RuntimeException e) {
                // Android 12+ refuses a foreground service started from the background: download without it (it runs
                // while the app is up) rather than leave the install marked running with no worker.
                Log.w("MediaPacks", "foreground service refused", e);
            }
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
                            if (stopped || isFinal(error) || attempt >= RETRIES) {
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
                    MediaDownloadService.finished();
                    send("finished", new JSObject());
                }
            }, "media-pack-" + t);
            worker.setPriority(Thread.MIN_PRIORITY);
            worker.start();
        }
        call.resolve();
    }

    /** The bytes each unfinished download in `dir` has on disk, by its pack's checksum. */
    static Map<String, Long> partialBytes(File dir) {
        Map<String, Long> out = new HashMap<>();
        File[] partials = dir.listFiles();
        for (int i = 0; partials != null && i < partials.length; i++) {
            String name = partials[i].getName();
            if (!name.endsWith(".zip")) continue;
            String sha = name.substring(0, name.length() - 4);
            if (SHA256.matcher(sha).matches()) out.put(sha, partials[i].length());
        }
        return out;
    }

    /**
     * Deletes the partial downloads in `dir` that no pack in `wanted` names and that nothing touched for `maxAgeMs`. A
     * download the player stopped stays, even while another pack installs, so asking for it again resumes it.
     */
    static void prunePartials(File dir, Set<String> wanted, long now, long maxAgeMs) {
        File[] partials = dir.listFiles();
        for (int i = 0; partials != null && i < partials.length; i++) {
            File f = partials[i];
            //noinspection ResultOfMethodCallIgnored
            if (!wanted.contains(f.getName()) && now - f.lastModified() > maxAgeMs) f.delete();
        }
    }

    @PluginMethod
    public void remove(PluginCall call) {
        // Held for the removal, so no install starts and places files this removal then deletes.
        if (!running.compareAndSet(false, true)) {
            call.reject("installing");
            return;
        }
        // Off Capacitor's one plugin thread: thousands of files to delete would hold every other plugin's calls.
        new Thread(() -> {
            try {
                removePack(call);
            } finally {
                running.set(false);
                // An install's last worker may have ended while this removal held the flag: its service saw the
                // install still running and stayed. Check again now that the flag is down.
                MediaDownloadService.finished();
            }
        }, "media-remove").start();
    }

    private void removePack(PluginCall call) {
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

    /**
     * Settings > Downloaded media > Repair (#1621): reads every file of the installed packs among `packs` and answers the
     * names of those with a file missing or changed. Their record loses its checksum, so they count as due: the page's
     * next install (or the next launch's catch-up) downloads them again, and until then the game keeps what still works.
     */
    @PluginMethod
    public void check(PluginCall call) {
        // Held for the check, so no install or removal changes the files while they are read.
        if (!running.compareAndSet(false, true)) {
            call.reject("installing");
            return;
        }
        checking.set(true);
        new Thread(() -> {
            JSObject ret = new JSObject();
            String error = null;
            try {
                ret.put("damaged", checkPacks(root(), call.getArray("packs", new JSArray())));
            } catch (Exception e) {
                error = String.valueOf(e.getMessage());
            } finally {
                running.set(false);
                checking.set(false);
                // As after a removal: an install's last worker may have left its service up while the flag was held.
                MediaDownloadService.finished();
            }
            // Answered once the flag is down, so the page's download of what is damaged is not refused.
            if (error == null) call.resolve(ret);
            else call.reject(error);
            // For a page that reloaded meanwhile: it read "running" and waits to hear the end.
            send("finished", new JSObject());
        }, "media-check").start();
    }

    static JSONArray checkPacks(File root, JSONArray packs) throws Exception {
        JSONArray installed;
        synchronized (LOCK) {
            installed = readInstalled(root);
        }
        JSONArray damaged = new JSONArray();
        Set<String> names = new HashSet<>();
        for (int i = 0; i < packs.length(); i++) {
            JSONObject want = packs.getJSONObject(i);
            for (int j = 0; j < installed.length(); j++) {
                JSONObject have = installed.getJSONObject(j);
                // A pack at another version is due for a download already.
                if (!want.getString("name").equals(have.optString("name"))
                        || !want.getString("sha256").equalsIgnoreCase(have.optString("sha256"))) continue;
                if (!isSound(root, have, want.isNull("contents") ? null : want.getString("contents"))) {
                    names.add(have.getString("name"));
                    damaged.put(have.getString("name"));
                }
            }
        }
        if (names.isEmpty()) return damaged;
        synchronized (LOCK) {
            JSONArray list = readInstalled(root);
            for (int i = 0; i < list.length(); i++) {
                JSONObject p = list.getJSONObject(i);
                if (names.contains(p.optString("name"))) p.put("sha256", "");
            }
            writeInstalled(root, list);
        }
        return damaged;
    }

    /**
     * Whether every file of `pack` is on disk and, where the page knows what they add up to, whole: a SHA-256 over
     * `<name>\n<size>\n<crc32>\n` for each file in the zip's order, as `scripts/lib/assets.mjs` `contentsOf` writes it.
     */
    private static boolean isSound(File root, JSONObject pack, String contents) throws Exception {
        File dir = safeChild(root, pack.getString("dir"));
        JSONArray files = pack.getJSONArray("files");
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] buf = new byte[1 << 16];
        for (int i = 0; i < files.length(); i++) {
            String name = files.getString(i);
            File file = safeChild(dir, name);
            if (!file.isFile()) return false;
            if (contents == null) continue;
            CRC32 crc = new CRC32();
            long size = 0;
            try (InputStream in = new FileInputStream(file)) {
                int n;
                while ((n = in.read(buf)) > 0) {
                    crc.update(buf, 0, n);
                    size += n;
                }
            } catch (java.io.IOException e) {
                // A file that can't be read is damage too.
                return false;
            }
            String line = name + "\n" + size + "\n" + String.format(java.util.Locale.ROOT, "%08x", crc.getValue()) + "\n";
            digest.update(line.getBytes(StandardCharsets.UTF_8));
        }
        return contents == null || hex(digest.digest()).equalsIgnoreCase(contents);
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

    /** Claims `paths` for a pack about to write them (see {@link #CLAIMED}). */
    static void claim(List<String> paths) {
        synchronized (LOCK) {
            for (String p : paths) CLAIMED.merge(p, 1, Integer::sum);
        }
    }

    /** Gives back a claim taken with {@link #claim}. */
    static void release(List<String> paths) {
        synchronized (LOCK) {
            for (String p : paths) CLAIMED.computeIfPresent(p, (k, n) -> n > 1 ? n - 1 : null);
        }
    }

    /**
     * Records an unpacked pack in installed.json, then removes the files its old version had and this one dropped,
     * unless another installed pack holds them or a pack still unpacking has claimed them (this pack's own files are
     * among its claims). Gives the pack's claim back once it is recorded, or if recording fails.
     */
    static void recordInstalled(File root, JSONObject record, List<String> claimed) throws Exception {
        synchronized (LOCK) {
            try {
                JSONArray list = readInstalled(root);
                JSONArray kept = new JSONArray();
                JSONObject old = null;
                for (int i = 0; i < list.length(); i++) {
                    JSONObject p = list.getJSONObject(i);
                    if (record.getString("name").equals(p.optString("name"))) old = p;
                    else kept.put(p);
                }
                kept.put(record);
                writeInstalled(root, kept);
                if (old != null) removeFiles(root, old, keepWith(filesOf(root, kept)));
            } finally {
                // Given back under the lock the removals take, so no removal finds a file in neither place.
                release(claimed);
            }
        }
    }

    /** `held` plus every file a pack still unpacking claims: what removing an old version's files must keep. */
    static Set<String> keepWith(Set<String> held) {
        synchronized (LOCK) {
            Set<String> out = new HashSet<>(held);
            out.addAll(CLAIMED.keySet());
            return out;
        }
    }

    static final String CHECKSUM_MISMATCH = "checksum mismatch";
    static final String SIZE_MISMATCH = "size mismatch";
    static final String NOT_IN_FILE = "not in the file";

    /**
     * An error another try can't mend: the release's file is not the one the page named (a bad upload, or a manifest
     * out of step with the release), so trying again would only download the whole pack again.
     */
    /**
     * A mismatch over bytes that include an earlier run's partial is tried again (the partial is gone by then, so the
     * next try downloads it all): only a mismatch over one whole fresh download is final.
     */
    static String retryableIf(boolean fromPartial, String error) {
        return fromPartial ? "damaged partial download, starting over (" + error + ")" : error;
    }

    static boolean isFinal(String error) {
        return error.startsWith(CHECKSUM_MISMATCH) || error.startsWith(SIZE_MISMATCH) || error.startsWith(NOT_IN_FILE);
    }

    /**
     * After an unpack fails partway (a full disk, most likely): deletes the files it placed (canonical paths) that no
     * installed pack lists and no other pack has claimed, since nothing records them and nothing else could ever reclaim
     * their space. Gives the claim back.
     */
    static void dropUnrecorded(File root, List<String> placed, List<String> claimed) throws Exception {
        synchronized (LOCK) {
            release(claimed);
            Set<String> keep = keepWith(filesOf(root, readInstalled(root)));
            for (String p : placed) {
                //noinspection ResultOfMethodCallIgnored
                if (!keep.contains(p)) new File(p).delete();
            }
        }
    }

    /**
     * The temporary file `out` is written to before it is renamed into place: its whole name plus the pack's, since up
     * to three packs unpack into one folder at once (and `x.png` and `x.webp` must not share one either).
     */
    static File tempFile(File out, String pack) {
        return new File(out.getParentFile(), out.getName() + "." + pack.replaceAll("[^A-Za-z0-9_-]", "_") + ".mcpart");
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
    /**
     * True for a release asset of the content repo: under {@link #RELEASES}, as one tag and one file, with no `..`,
     * escaped separators, query or fragment that could reach another path once the URL is resolved.
     */
    static boolean fromReleases(String url) {
        if (url == null || !url.startsWith(RELEASES)) return false;
        String[] parts = url.substring(RELEASES.length()).split("/", -1);
        if (parts.length != 2) return false;
        for (String p : parts) {
            if (p.isEmpty() || p.equals(".") || p.equals("..") || p.matches(".*[?#\\\\].*")) return false;
            // Escapes the page writes are fine; an escaped dot, slash or backslash could still reach another path.
            if (p.toLowerCase().matches(".*%(2e|2f|5c).*")) return false;
        }
        return true;
    }

    static File safeChild(File parent, String rel) throws Exception {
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
        notifyProgress(pack, phase, received);
    }

    /** The notification's share of the install, and which kind of pack is downloading now. */
    private void notifyProgress(JSONObject pack, String phase, long have) {
        String name = pack.optString("name");
        if ("done".equals(phase)) received.put(name, pack.optLong("size"));
        else if (!"queued".equals(phase) && !"failed".equals(phase) && !"retry".equals(phase)) received.put(name, have);
        else return;
        long sum = 0;
        for (long n : received.values()) sum += n;
        long total = totalBytes;
        int share = total > 0 ? (int) Math.min(100, sum * 100 / total) : 0;
        MediaDownloadService.progress(getContext(), share, pack.optString("dir"));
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
        Uri from = source;
        if (from != null) copyFromFile(from, pack, sha, size, part);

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

        // Whether the bytes to check include a partial an earlier run left: a mismatch then may be that file's damage (a
        // power cut mid-write), which a fresh download mends, not a bad release file.
        boolean fromPartial = have > 0 && from == null;
        if (have < size) {
            HttpURLConnection conn = (HttpURLConnection) new URL(pack.getString("url")).openConnection();
            // Joined before connecting, so Cancel also ends a connect or a wait for headers.
            OPEN.add(conn);
            try {
                if (cancel.get()) throw new Exception(CANCELLED);
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(30000);
                if (have > 0) conn.setRequestProperty("Range", "bytes=" + have + "-");
                int status = conn.getResponseCode();
                if (status / 100 != 2) throw new Exception("HTTP " + status);
                if (have > 0 && status != 206) {
                    digest.reset();
                    have = 0;
                    fromPartial = false;
                }
                // A response that can't add up to the pack's size fails at once, before a byte of it is read.
                long length = conn.getContentLengthLong();
                if (length >= 0 && have + length != size) {
                    //noinspection ResultOfMethodCallIgnored
                    part.delete();
                    throw new Exception(SIZE_MISMATCH + " (" + (have + length) + " bytes, expected " + size + ")");
                }
                try (InputStream in = conn.getInputStream(); RandomAccessFile out = new RandomAccessFile(part, "rw")) {
                    out.setLength(have);
                    out.seek(have);
                    long last = System.currentTimeMillis();
                    emit(pack, "download", have, null);
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        // Never past the pack's size, whatever the server says it sends.
                        if (have + n > size) {
                            out.setLength(0);
                            throw new Exception(SIZE_MISMATCH + " (over " + size + " bytes)");
                        }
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
                }
            } finally {
                OPEN.remove(conn);
                conn.disconnect();
            }
            // Ended cleanly but short (a connection some servers close politely): kept, and the next try resumes it.
            if (have < size) throw new Exception("incomplete (" + have + " of " + size + " bytes)");
        }

        emit(pack, "verify", have, null);
        String got = hex(digest.digest());
        if (!got.equals(sha)) {
            //noinspection ResultOfMethodCallIgnored
            part.delete();
            throw new Exception(retryableIf(fromPartial, CHECKSUM_MISMATCH + " (" + got + ")"));
        }

        emit(pack, "unpack", have, null);
        JSONArray files = new JSONArray();
        String packName = pack.getString("name");
        List<String> claimed = new ArrayList<>();
        List<String> placed = new ArrayList<>();
        try (ZipFile zip = new ZipFile(part)) {
            // Every file is claimed before the first is written, and given back once the pack is recorded (or failed).
            List<String> paths = new ArrayList<>();
            Enumeration<? extends ZipEntry> listing = zip.entries();
            while (listing.hasMoreElements()) {
                ZipEntry entry = listing.nextElement();
                if (!entry.isDirectory()) paths.add(safeChild(target, entry.getName()).getCanonicalPath());
            }
            claim(paths);
            claimed.addAll(paths);
            Enumeration<? extends ZipEntry> entries = zip.entries();
            while (entries.hasMoreElements()) {
                ZipEntry entry = entries.nextElement();
                if (entry.isDirectory()) continue;
                File out = safeChild(target, entry.getName());
                //noinspection ResultOfMethodCallIgnored
                out.getParentFile().mkdirs();
                File tmp = tempFile(out, packName);
                try (InputStream in = zip.getInputStream(entry); FileOutputStream o = new FileOutputStream(tmp)) {
                    int n;
                    while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
                    // On disk before installed.json lists it: a power cut must not leave a listed pack with empty files.
                    o.getFD().sync();
                } catch (Exception e) {
                    //noinspection ResultOfMethodCallIgnored
                    tmp.delete();
                    throw e;
                }
                if (!tmp.renameTo(out)) {
                    //noinspection ResultOfMethodCallIgnored
                    tmp.delete();
                    throw new Exception("could not place " + entry.getName());
                }
                placed.add(out.getCanonicalPath());
                files.put(entry.getName());
            }
        } catch (Exception e) {
            dropUnrecorded(root, placed, claimed);
            throw e;
        }

        JSONObject record = new JSONObject();
        record.put("name", pack.getString("name"));
        record.put("sha256", sha);
        record.put("dir", pack.getString("dir"));
        record.put("bytes", size);
        record.put("files", files);
        recordInstalled(root, record, claimed);
        //noinspection ResultOfMethodCallIgnored
        part.delete();
        emit(pack, "done", have, null);
    }
}
