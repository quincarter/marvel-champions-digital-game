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
    public void acceptsOnlyAFullChecksum() {
        assertTrue(MediaPacksPlugin.SHA256.matcher("a".repeat(64)).matches());
        assertFalse(MediaPacksPlugin.SHA256.matcher("a".repeat(63)).matches());
        assertFalse(MediaPacksPlugin.SHA256.matcher("../../x").matches());
    }
}
