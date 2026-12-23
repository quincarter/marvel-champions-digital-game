package com.quincarter.marvelchampions;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import java.io.File;
import java.nio.file.Files;
import java.util.Collections;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

/** The downloader's guards that run without a device (#1486); the Rust shell tests the same rules. */
public class MediaPacksPluginTest {
    private static final long WEEK = 7L * 24 * 60 * 60 * 1000;

    @Test
    public void refusesPathsThatClimbOutOfTheFolder() throws Exception {
        File root = Files.createTempDirectory("mc-media").toFile();
        assertTrue(MediaPacksPlugin.safeChild(root, "bundles/cards/01001a.png").getPath().startsWith(root.getPath()));
        assertThrows(Exception.class, () -> MediaPacksPlugin.safeChild(root, "../outside.png"));
        assertThrows(Exception.class, () -> MediaPacksPlugin.safeChild(root, "a/../../outside.png"));
    }

    @Test
    public void keepsAStoppedDownloadAndDropsAWeekOldOne() throws Exception {
        File dir = Files.createTempDirectory("mc-partial").toFile();
        File wanted = new File(dir, "aa.zip");
        File stopped = new File(dir, "bb.zip");
        File stale = new File(dir, "cc.zip");
        for (File f : new File[] {wanted, stopped, stale}) assertTrue(f.createNewFile());
        long now = System.currentTimeMillis();
        assertTrue(stale.setLastModified(now - WEEK - 60_000));
        assertTrue(wanted.setLastModified(now - WEEK - 60_000));
        MediaPacksPlugin.prunePartials(dir, Collections.singleton("aa.zip"), now, WEEK);
        assertTrue(wanted.exists());
        assertTrue(stopped.exists());
        assertFalse(stale.exists());
    }

    @Test
    public void saysWhatEachUnfinishedDownloadHasOnDisk() throws Exception {
        File dir = Files.createTempDirectory("mc-partial").toFile();
        String sha = "ab".repeat(32);
        Files.write(new File(dir, sha + ".zip").toPath(), new byte[7]);
        Files.write(new File(dir, "notes.zip").toPath(), new byte[3]);
        assertEquals(Collections.singletonMap(sha, 7L), MediaPacksPlugin.partialBytes(dir));
        assertTrue(MediaPacksPlugin.partialBytes(new File(dir, "none")).isEmpty());
    }

    @Test
    public void anAllMediaFileNamesItsPacksAndWhereTheyLie() throws Exception {
        String sha = "ab".repeat(32);
        File file = File.createTempFile("all", ".mcmedia");
        try (java.util.zip.ZipOutputStream zip = new java.util.zip.ZipOutputStream(new java.io.FileOutputStream(file))) {
            for (String name : new String[] {"readme.txt", sha.toUpperCase() + ".zip", "short.zip"}) {
                byte[] bytes = ("the bytes of " + name).getBytes();
                java.util.zip.CRC32 crc = new java.util.zip.CRC32();
                crc.update(bytes);
                java.util.zip.ZipEntry entry = new java.util.zip.ZipEntry(name);
                entry.setMethod(java.util.zip.ZipEntry.STORED);
                entry.setSize(bytes.length);
                entry.setCrc(crc.getValue());
                zip.putNextEntry(entry);
                zip.write(bytes);
            }
        }
        try (java.io.RandomAccessFile in = new java.io.RandomAccessFile(file, "r")) {
            java.util.Map<String, AllMediaFile.Entry> packs = AllMediaFile.packs(in.getChannel());
            assertEquals(Collections.singleton(sha), packs.keySet());
            AllMediaFile.Entry entry = packs.get(sha);
            byte[] bytes = new byte[(int) entry.size];
            in.seek(entry.offset);
            in.readFully(bytes);
            assertEquals("the bytes of " + sha.toUpperCase() + ".zip", new String(bytes));
        }
        File other = File.createTempFile("other", ".bin");
        Files.write(other.toPath(), "this is not a zip file at all".getBytes());
        try (java.io.RandomAccessFile in = new java.io.RandomAccessFile(other, "r")) {
            assertTrue(AllMediaFile.packs(in.getChannel()).isEmpty());
        }
    }

    @Test
    public void aCheckFindsChangedAndMissingFilesAndMarksTheirPacksDue() throws Exception {
        // The digest of a.mp3 = "one", sub/b.mp3 = "two": the same in assets.test.mjs and media_packs.rs.
        String contents = "879b3357a149a17d13af57eec56f9b195f4dc5aec4279396dcb265f69151eb0c";
        File root = Files.createTempDirectory("mc-check").toFile();
        JSONArray installed = new JSONArray();
        JSONArray ask = new JSONArray();
        for (String name : new String[] {"sound", "changed", "missing", "older"}) {
            File sub = new File(new File(root, name), "sub");
            assertTrue(sub.mkdirs());
            Files.write(new File(root, name + "/a.mp3").toPath(), "one".getBytes());
            Files.write(new File(sub, "b.mp3").toPath(), "two".getBytes());
            installed.put(new JSONObject().put("name", name).put("sha256", name.equals("older") ? "old" : "aa")
                    .put("dir", name).put("bytes", 6).put("files", new JSONArray().put("a.mp3").put("sub/b.mp3")));
            ask.put(new JSONObject().put("name", name).put("sha256", "AA").put("contents", contents));
        }
        Files.write(new File(root, "installed.json").toPath(), installed.toString().getBytes());
        // The same size, so only its bytes tell.
        Files.write(new File(root, "changed/a.mp3").toPath(), "onE".getBytes());
        assertTrue(new File(root, "missing/sub/b.mp3").delete());
        assertTrue(new File(root, "older/a.mp3").delete());
        assertEquals("[\"changed\",\"missing\"]", MediaPacksPlugin.checkPacks(root, ask).toString());
        JSONArray after = MediaPacksPlugin.readInstalled(root);
        assertEquals("aa", after.getJSONObject(0).getString("sha256"));
        assertEquals("", after.getJSONObject(1).getString("sha256"));
        assertEquals(2, after.getJSONObject(1).getJSONArray("files").length());
        assertEquals("old", after.getJSONObject(3).getString("sha256"));
    }

    @Test
    public void takesOnlyAReleaseAssetOfTheContentRepo() {
        String r = MediaPacksPlugin.RELEASES;
        assertTrue(MediaPacksPlugin.fromReleases(r + "media-abc/card-art-core.zip"));
        assertFalse(MediaPacksPlugin.fromReleases(r + "../../../other/repo/x.zip"));
        assertFalse(MediaPacksPlugin.fromReleases(r + "tag/%2e%2e/x.zip"));
        assertFalse(MediaPacksPlugin.fromReleases(r + "tag/%2E%2E"));
        assertFalse(MediaPacksPlugin.fromReleases(r + "tag%2f..%2fx/y.zip"));
        assertTrue(MediaPacksPlugin.fromReleases(r + "tag/cards%20es.zip"));
        assertFalse(MediaPacksPlugin.fromReleases(r + "tag/x.zip?y=1"));
        assertFalse(MediaPacksPlugin.fromReleases("https://example.com/x.zip"));
    }

    @Test
    public void tempNamesDifferPerPackAndKeepTheWholeName() {
        File out = new File("cards", "x.png");
        assertEquals(new File("cards", "x.png.card-art-core.mcpart"), MediaPacksPlugin.tempFile(out, "card-art-core"));
        assertNotEquals(MediaPacksPlugin.tempFile(out, "card-art-core"), MediaPacksPlugin.tempFile(out, "card-art-es"));
        assertNotEquals(MediaPacksPlugin.tempFile(out, "a"), MediaPacksPlugin.tempFile(new File("cards", "x.webp"), "a"));
        assertEquals(new File("cards", "x.png.___a_b.mcpart"), MediaPacksPlugin.tempFile(out, "../a/b"));
    }

    @Test
    public void anUpdateKeepsFilesAPackStillUnpackingClaims() throws Exception {
        String moved = new File(Files.createTempDirectory("mc-claim").toFile(), "moved.png").getCanonicalPath();
        List<String> one = Collections.singletonList(moved);
        assertFalse(MediaPacksPlugin.keepWith(Collections.emptySet()).contains(moved));
        MediaPacksPlugin.claim(one);
        MediaPacksPlugin.claim(one);
        assertTrue(MediaPacksPlugin.keepWith(Collections.emptySet()).contains(moved));
        // Two packs claim it: it stays kept until both are recorded.
        MediaPacksPlugin.release(one);
        assertTrue(MediaPacksPlugin.keepWith(Collections.emptySet()).contains(moved));
        MediaPacksPlugin.release(one);
        assertFalse(MediaPacksPlugin.keepWith(Collections.emptySet()).contains(moved));
    }

    @Test
    public void aFailedUnpackDropsOnlyTheFilesNothingElseHolds() throws Exception {
        File root = Files.createTempDirectory("mc-dropped").toFile();
        File music = new File(root, "music");
        assertTrue(music.mkdirs());
        List<String> placed = new java.util.ArrayList<>();
        for (String name : new String[] {"mine.mp3", "shared.mp3", "claimed.mp3"}) {
            File f = new File(music, name);
            Files.write(f.toPath(), new byte[] {1});
            placed.add(f.getCanonicalPath());
        }
        MediaPacksPlugin.recordInstalled(
                root, record("a", "shared.mp3").put("name", "music-other").put("dir", "music"), Collections.emptyList());
        List<String> other = Collections.singletonList(placed.get(2));
        MediaPacksPlugin.claim(other);
        MediaPacksPlugin.claim(placed);
        MediaPacksPlugin.dropUnrecorded(root, placed, placed);
        assertFalse(new File(placed.get(0)).exists());
        assertTrue(new File(placed.get(1)).exists());
        assertTrue(new File(placed.get(2)).exists());
        MediaPacksPlugin.release(other);
    }

    @Test
    public void onlyAMismatchIsFinal() {
        assertTrue(MediaPacksPlugin.isFinal("checksum mismatch (ab)"));
        assertTrue(MediaPacksPlugin.isFinal("size mismatch (3 bytes, expected 4)"));
        assertFalse(MediaPacksPlugin.isFinal("HTTP 503"));
        assertFalse(MediaPacksPlugin.isFinal(MediaPacksPlugin.retryableIf(true, "checksum mismatch (ab)")));
        assertTrue(MediaPacksPlugin.isFinal(MediaPacksPlugin.retryableIf(false, "checksum mismatch (ab)")));
    }

    @Test
    public void acceptsOnlyAFullChecksum() {
        assertTrue(MediaPacksPlugin.SHA256.matcher("a".repeat(64)).matches());
        assertFalse(MediaPacksPlugin.SHA256.matcher("a".repeat(63)).matches());
        assertFalse(MediaPacksPlugin.SHA256.matcher("../../x").matches());
    }

    @Test
    public void anUpdateKeepsAFileAnotherPackIsStillUnpacking() throws Exception {
        File root = Files.createTempDirectory("mc-record").toFile();
        File dir = new File(root, "assets/card-art");
        assertTrue(dir.mkdirs());
        for (String f : new String[] { "moved.png", "gone.png" }) Files.write(new File(dir, f).toPath(), new byte[] { 1 });
        MediaPacksPlugin.recordInstalled(root, record("old", "moved.png", "gone.png"), Collections.emptyList());
        // card-art-wave1 is still unpacking moved.png when card-art-core's update, which dropped it, is recorded.
        List<String> wave1 = Collections.singletonList(new File(dir, "moved.png").getCanonicalPath());
        MediaPacksPlugin.claim(wave1);
        try {
            MediaPacksPlugin.recordInstalled(root, record("new"), Collections.emptyList());
            assertTrue(new File(dir, "moved.png").exists());
            assertFalse(new File(dir, "gone.png").exists());
            assertTrue(MediaPacksPlugin.readInstalled(root).toString().contains("\"new\""));
        } finally {
            MediaPacksPlugin.release(wave1);
        }
    }

    private static org.json.JSONObject record(String sha, String... files) throws Exception {
        org.json.JSONObject record = new org.json.JSONObject();
        record.put("name", "card-art-core");
        record.put("sha256", sha);
        record.put("dir", "assets/card-art");
        record.put("bytes", 1);
        record.put("files", new org.json.JSONArray(java.util.Arrays.asList(files)));
        return record;
    }
}
