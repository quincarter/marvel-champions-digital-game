// node --test scripts/lib/ (pnpm test:scripts). The media bundle library: manifest checks, selection, path mapping,
// the zip round trip and the install rules for files a checkout already has.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import {
  allMediaBundles,
  bundleOwns,
  cacheDir,
  contentsOf,
  dependentsOf,
  derivedFiles,
  extractZip,
  installBundle,
  isCurrent,
  isDefaultBundle,
  isDerived,
  listFiles,
  mapIncoming,
  parseManifest,
  placeIncoming,
  previewMedia,
  readManifest,
  readState,
  readUnpacked,
  readZipEntries,
  releaseUrl,
  selectBundles,
  sourcesOf,
  sameFile,
  sha256File,
  tagFor,
  unpackInto,
  writeState,
  writeZip,
} from "./assets.mjs";

const SHA = "a".repeat(64);
const temps = [];
async function temp() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "mc-assets-test-"));
  temps.push(dir);
  return dir;
}
after(() => Promise.all(temps.map((dir) => fs.rm(dir, { recursive: true, force: true }))));

async function writeFiles(base, files) {
  for (const [rel, content] of Object.entries(files)) {
    const file = path.join(base, ...rel.split("/"));
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, content);
  }
}

const CARDS = "assets/card-art/bundles/cards";
const manifest = parseManifest({
  repo: "owner/content",
  bundles: [
    { name: "card-art-core", group: "card-art", dir: CARDS, prefixes: ["01"] },
    { name: "card-art-wave1", group: "card-art", dir: CARDS, prefixes: ["02", "03"] },
    { name: "music-title", group: "music", dir: "music/title" },
    { name: "artifacts", group: "artifacts", kind: "archive", dir: "artifacts" },
  ],
});

describe("parseManifest", () => {
  it("defaults the repo and the kind", () => {
    const m = parseManifest({ bundles: [{ name: "art-title", group: "art", dir: "art/title" }] });
    assert.equal(m.repo, "quincarter/marvel-champions-content");
    assert.equal(m.bundles[0].kind, "media");
  });

  it("rejects a duplicate name", () => {
    const b = { name: "music-title", group: "music", dir: "music/title" };
    assert.throws(() => parseManifest({ bundles: [b, { ...b, dir: "music/other" }] }), /duplicate name/);
  });

  it("rejects two bundles that could claim the same scan", () => {
    const bundles = [
      { name: "a", group: "card-art", dir: CARDS, prefixes: ["01"] },
      { name: "b", group: "card-art", dir: CARDS, prefixes: ["010"] },
    ];
    assert.throws(() => parseManifest({ bundles }), /overlap on prefix/);
    assert.throws(
      () => parseManifest({ bundles: [bundles[0], { name: "c", group: "card-art", dir: CARDS }] }),
      /both own all/,
    );
  });

  it("rejects nested folders and paths out of the repo", () => {
    const bundles = [
      { name: "a", group: "art", dir: "art" },
      { name: "b", group: "art", dir: "art/title" },
    ];
    assert.throws(() => parseManifest({ bundles }), /nested/);
    assert.throws(() => parseManifest({ bundles: [{ name: "a", group: "art", dir: "../art" }] }), /inside the repo/);
    assert.throws(() => parseManifest({ bundles: [{ name: "a", group: "art", dir: "C:/art" }] }), /inside the repo/);
  });

  it("checks a packed bundle's release fields", () => {
    const b = { name: "a", group: "art", dir: "art/a", sha256: SHA, tag: "a-aaaaaaaaaaaa", file: "a.zip", size: 10 };
    assert.equal(parseManifest({ bundles: [b] }).bundles[0].sha256, SHA);
    assert.throws(() => parseManifest({ bundles: [{ ...b, sha256: "abc" }] }), /64 hex/);
    assert.throws(() => parseManifest({ bundles: [{ ...b, size: 3 * 1024 ** 3 }] }), /bad size/);
    assert.throws(() => parseManifest({ bundles: [{ ...b, file: "a.tar" }] }), /\.zip/);
    assert.throws(() => parseManifest({ bundles: [{ ...b, contents: "abc" }] }), /contents must be 64 hex/);
  });

  it("takes optional only as a boolean", () => {
    const b = { name: "pack-art-x", group: "pack-art", dir: "content-packs/community/x", optional: true };
    assert.equal(parseManifest({ bundles: [b] }).bundles[0].optional, true);
    assert.throws(() => parseManifest({ bundles: [{ ...b, optional: "yes" }] }), /optional must be true or false/);
  });
});

describe("optional bundles (pack-art)", () => {
  const packs = parseManifest({
    bundles: [
      { name: "music-title", group: "music", dir: "music/title" },
      { name: "pack-art-a", group: "pack-art", dir: "content-packs/community/a", optional: true },
      { name: "pack-art-b", group: "pack-art", dir: "content-packs/community/b", optional: true },
      { name: "artifacts", group: "artifacts", kind: "archive", dir: "artifacts" },
    ],
  });
  const names = (selector) => selectBundles(packs, selector).map((b) => b.name);

  it("are left out of a plain fetch and of all", () => {
    assert.deepEqual(names(undefined), ["music-title"]);
    assert.deepEqual(names("all"), ["music-title"]);
    assert.deepEqual(
      packs.bundles.filter(isDefaultBundle).map((b) => b.name),
      ["music-title"],
    );
  });

  it("are fetched by group or name, also next to all", () => {
    assert.deepEqual(names("pack-art"), ["pack-art-a", "pack-art-b"]);
    assert.deepEqual(names("pack-art-b"), ["pack-art-b"]);
    assert.deepEqual(names("all pack-art"), ["music-title", "pack-art-a", "pack-art-b"]);
  });

  it("own only the pictures in a pack folder, not its tracked JSON, scripts or docs", () => {
    const a = packs.bundles[1];
    assert.ok(bundleOwns(a, "cards/en/x.a.01a.webp"));
    assert.ok(bundleOwns(a, "alt-art/es/01088.webp"));
    assert.ok(!bundleOwns(a, "cards/x.a.01a.json"));
    assert.ok(!bundleOwns(a, "pack.json"));
    assert.ok(!bundleOwns(a, "abilities/index.ts"));
    assert.ok(!bundleOwns(a, "fetch-art.sh"));
    assert.ok(!bundleOwns(a, "CREDITS.md"));
  });
});

describe("derived bundles (card-art-es-fill, #1486)", () => {
  const ES = "assets/card-art-locales/es/bundles/cards";
  const fill = { name: "card-art-es-fill", group: "card-art-es", dir: CARDS, missingFrom: ES, optional: true };
  const bundles = [
    { name: "card-art-core", group: "card-art", dir: CARDS, prefixes: ["01"] },
    { name: "card-art-wave1", group: "card-art", dir: CARDS, prefixes: ["02", "03"] },
    { name: "card-art-es", group: "card-art-es", dir: ES },
    fill,
    { name: "music-title", group: "music", dir: "music/title" },
  ];
  const m = parseManifest({ bundles });
  const names = (list) => list.map((b) => b.name);

  it("may share its folder with the bundles it repeats", () => {
    const parsed = m.bundles.find((b) => b.name === "card-art-es-fill");
    assert.equal(isDerived(parsed), true);
    assert.equal(parsed.missingFrom, ES);
    assert.deepEqual(names(sourcesOf(m, parsed)), ["card-art-core", "card-art-wave1", "card-art-es"]);
  });

  it("must be an optional media bundle without prefixes, from two folders other bundles own", () => {
    const without = bundles.filter((b) => b !== fill);
    const bad = (change, message) =>
      assert.throws(() => parseManifest({ bundles: [...without, { ...fill, ...change }] }), message);
    bad({ optional: undefined }, /must be optional/);
    bad({ optional: false }, /must be optional/);
    bad({ prefixes: ["01"] }, /takes no prefixes/);
    bad({ kind: "archive" }, /only a media bundle/);
    bad({ missingFrom: CARDS }, /another folder than dir/);
    bad({ missingFrom: "../es" }, /missingFrom must be a relative path/);
    bad({ missingFrom: 3 }, /missingFrom must be a relative path/);
    bad({ missingFrom: "assets/card-art-locales/fr/bundles/cards" }, /no bundle owns its missingFrom/);
    bad({ dir: "assets/card-art/elsewhere" }, /no bundle owns its dir/);
    // Two derived bundles never count as owning a folder for each other.
    assert.throws(
      () =>
        parseManifest({
          bundles: [...without, { ...fill, name: "x", dir: "assets/card-art/elsewhere", missingFrom: CARDS }],
        }),
      /no bundle owns its dir/,
    );
  });

  it("is never fetched: not by all, not by its group, and naming it says what to fetch", () => {
    assert.equal(names(selectBundles(m, undefined)).includes("card-art-es-fill"), false);
    assert.equal(names(selectBundles(m, "all card-art-es")).includes("card-art-es-fill"), false);
    assert.deepEqual(names(selectBundles(m, "card-art-es")), ["card-art-es"]);
    assert.throws(() => selectBundles(m, "card-art-es-fill"), /never fetched; fetch card-art-core card-art-wave1/);
  });

  it("takes no incoming file, so a scan of an unlisted pack is still an error", () => {
    const { files, errors } = mapIncoming(m, [`${CARDS}/01001a.png`, `${CARDS}/99001a.png`, `${ES}/01001a.png`]);
    assert.deepEqual(
      files.map((f) => f.bundle.name),
      ["card-art-core", "card-art-es"],
    );
    assert.equal(errors.length, 1);
    assert.match(errors[0], /99001a\.png: no bundle/);
  });

  it("is repacked when a bundle of either folder is", () => {
    assert.deepEqual(names(dependentsOf(m, ["card-art-es"])), ["card-art-es-fill"]);
    assert.deepEqual(names(dependentsOf(m, ["card-art-wave1"])), ["card-art-es-fill"]);
    assert.deepEqual(names(dependentsOf(m, ["music-title"])), []);
  });

  it("holds the English scans whose path the Spanish set lacks, Balanced and V2 scans included", () => {
    const parsed = m.bundles.find((b) => b.name === "card-art-es-fill");
    const english = [
      "01001a.png",
      "01001a-v2.png", // no Spanish V2 scan: the web build serves this English one, not the Spanish normal scan
      "01002.png",
      "02001.png",
      "02001-balanced.png",
      "03005.jpg",
      "99001.png", // no bundle ships it, so the app never has it
      "README.md", // not media
    ];
    const spanish = [
      "01001a.png",
      "02001-balanced.png",
      "03005.png", // another file than 03005.jpg: the card record names one path, served per path
      "SOURCE.md",
    ];
    assert.deepEqual(derivedFiles(m, parsed, english, spanish), [
      "01001a-v2.png",
      "01002.png",
      "02001.png",
      "03005.jpg",
    ]);
    assert.deepEqual(derivedFiles(m, parsed, ["01001a.png"], ["01001a.png"]), []);
  });

  it("packs the same files to the same bytes", async () => {
    const parsed = m.bundles.find((b) => b.name === "card-art-es-fill");
    const root = await temp();
    await writeFiles(path.join(root, CARDS), { "01001a.png": "en 1", "02001.png": "en 2", "03001.png": "en 3" });
    await writeFiles(path.join(root, ES), { "02001.png": "es 2" });
    const pack = async (out) => {
      const files = derivedFiles(
        m,
        parsed,
        await listFiles(path.join(root, CARDS)),
        await listFiles(path.join(root, ES)),
      );
      return writeZip(path.join(root, CARDS), files, path.join(root, out));
    };
    const first = await pack("a.zip");
    const second = await pack("b.zip");
    assert.equal(first.files, 2);
    assert.equal(first.sha256, second.sha256);
    assert.deepEqual(await extractZip(path.join(root, "a.zip"), path.join(root, "out")), ["01001a.png", "03001.png"]);
    // Spanish gains a scan: the fill-in shrinks, so its sha256 (and its release tag) changes.
    await writeFiles(path.join(root, ES), { "03001.png": "es 3" });
    const shrunk = await pack("c.zip");
    assert.equal(shrunk.files, 1);
    assert.notEqual(shrunk.sha256, first.sha256);
  });
});

describe("selectBundles", () => {
  const names = (selector) => selectBundles(manifest, selector).map((b) => b.name);

  it("takes every media bundle by default, never the archive", () => {
    assert.deepEqual(names(undefined), ["card-art-core", "card-art-wave1", "music-title"]);
    assert.deepEqual(names("all"), names(""));
  });

  it("takes nothing for none", () => {
    assert.deepEqual(names("none"), []);
  });

  it("takes groups and names, comma- or space-separated", () => {
    assert.deepEqual(names("music"), ["music-title"]);
    assert.deepEqual(names("card-art-wave1, music"), ["card-art-wave1", "music-title"]);
    assert.deepEqual(names("artifacts"), ["artifacts"]);
    assert.deepEqual(names("all artifacts").at(-1), "artifacts");
  });

  it("refuses a name it doesn't know", () => {
    assert.throws(() => names("musik"), /no bundle or group named musik/);
  });
});

describe("path mapping", () => {
  const [core, wave1] = manifest.bundles;
  it("gives a scan to the bundle whose prefix starts its card code", () => {
    assert.ok(bundleOwns(core, "01001a.png"));
    assert.ok(!bundleOwns(core, "02001a.png"));
    assert.ok(bundleOwns(wave1, "03010.jpg"));
  });

  it("leaves non-media files (and the card backs, which no prefix names) in git", () => {
    const title = manifest.bundles[2];
    assert.ok(bundleOwns(title, "sub/theme.mp3"));
    assert.ok(!bundleOwns(title, "README.md"));
    assert.ok(!bundleOwns(title, ".gitkeep"));
    assert.ok(!manifest.bundles.some((b) => b.dir === CARDS && bundleOwns(b, "marvel-player-back.webp")));
  });

  it("archives everything in an archive bundle", () => {
    assert.ok(bundleOwns(manifest.bundles[3], "qa/notes.md"));
  });

  it("builds the release URL and the content-addressed tag", () => {
    const tag = tagFor("music-title", "0123456789abcdef".repeat(4));
    assert.equal(tag, "music-title-0123456789ab");
    assert.equal(
      releaseUrl("owner/content", { tag, file: "music-title.zip" }),
      "https://github.com/owner/content/releases/download/music-title-0123456789ab/music-title.zip",
    );
  });

  it("puts the cache under LOCALAPPDATA on Windows and XDG/.cache elsewhere, unless overridden", () => {
    assert.equal(cacheDir({ LOCALAPPDATA: "C:\\L" }, "win32", "C:\\H"), path.join("C:\\L", "mc-assets"));
    assert.equal(cacheDir({}, "linux", "/home/q"), path.join("/home/q", ".cache", "mc-assets"));
    assert.equal(cacheDir({ XDG_CACHE_HOME: "/x" }, "linux", "/home/q"), path.join("/x", "mc-assets"));
    assert.equal(cacheDir({ MC_ASSETS_CACHE: "/c" }, "linux", "/home/q"), path.resolve("/c"));
  });
});

describe("zip", () => {
  it("is deterministic and round-trips", async () => {
    const base = await temp();
    await writeFiles(base, { "b.png": "bee", "a/c.mp3": Buffer.alloc(70000, 7), "empty.png": "" });
    const files = ["b.png", "empty.png", "a/c.mp3"];
    const out = await temp();
    const first = await writeZip(base, files, path.join(out, "1.zip"));
    await new Promise((resolve) => setTimeout(resolve, 20));
    const second = await writeZip(base, [...files].reverse(), path.join(out, "2.zip"));
    assert.equal(first.sha256, second.sha256);
    assert.equal(first.sha256, await sha256File(path.join(out, "1.zip")));
    assert.equal(first.size, (await fs.stat(path.join(out, "1.zip"))).size);

    const dest = await temp();
    assert.deepEqual(await extractZip(path.join(out, "1.zip"), dest), ["a/c.mp3", "b.png", "empty.png"]);
    assert.equal(await fs.readFile(path.join(dest, "b.png"), "utf8"), "bee");
    assert.deepEqual(await fs.readFile(path.join(dest, "a", "c.mp3")), Buffer.alloc(70000, 7));
  });

  it("digests a bundle's files by name, size and crc, as the app's shells do", async () => {
    // The same digest is written out in the Rust, Java and Swift tests: the four must agree (issue #1621).
    const base = await temp();
    await writeFiles(base, { "a.mp3": "one", "sub/b.mp3": "two" });
    const zip = path.join(await temp(), "1.zip");
    const { contents } = await writeZip(base, ["sub/b.mp3", "a.mp3"], zip);
    assert.equal(contents, "879b3357a149a17d13af57eec56f9b195f4dc5aec4279396dcb265f69151eb0c");
    assert.equal(contentsOf(await readZipEntries(zip)), contents);
  });

  it("gives every packed bundle in the manifest its contents digest", async () => {
    const { bundles } = await readManifest(path.resolve(import.meta.dirname, "../.."));
    const without = bundles.filter((b) => b.sha256 && !b.contents).map((b) => b.name);
    assert.deepEqual(without, [], "pack them with this version of assets:pack, or Repair cannot check them");
  });

  it("refuses a corrupted file", async () => {
    const base = await temp();
    await writeFiles(base, { "x.png": "original" });
    const zip = path.join(await temp(), "x.zip");
    await writeZip(base, ["x.png"], zip);
    const bytes = await fs.readFile(zip);
    bytes[30 + "x.png".length] ^= 0xff; // the first data byte
    await fs.writeFile(zip, bytes);
    await assert.rejects(extractZip(zip, await temp()), /fails its crc/);
  });
});

describe("installBundle and isCurrent", () => {
  async function setup() {
    const source = await temp();
    await writeFiles(source, { "01001.png": "one", "01002.png": "two" });
    const root = await temp();
    const bundle = { name: "card-art-core", dir: CARDS, sha256: SHA };
    return { source, root, bundle, target: path.join(root, CARDS) };
  }

  it("places every file, then skips without touching anything", async () => {
    const { source, root, bundle, target } = await setup();
    const files = ["01001.png", "01002.png"];
    const { record, counts } = await installBundle({ sourceDir: source, files, targetDir: target });
    assert.equal(counts.installed, 2);
    assert.equal(await fs.readFile(path.join(target, "01002.png"), "utf8"), "two");
    const state = { bundles: { [bundle.name]: { sha256: SHA, complete: true, files: record } } };
    assert.equal(await isCurrent(root, bundle, state), true);
    assert.equal(await isCurrent(root, { ...bundle, sha256: "b".repeat(64) }, state), false);
    await fs.rm(path.join(target, "01001.png"));
    assert.equal(await isCurrent(root, bundle, state), false);
  });

  it("hard-links into the checkout so worktrees share the bytes", async () => {
    const { source, target } = await setup();
    const result = await installBundle({ sourceDir: source, files: ["01001.png"], targetDir: target });
    assert.equal(result.counts.installed, 1);
    const [a, b] = await Promise.all([
      fs.stat(path.join(source, "01001.png")),
      fs.stat(path.join(target, "01001.png")),
    ]);
    assert.equal(a.ino, b.ino);
    const again = await installBundle({ sourceDir: source, files: ["01001.png"], targetDir: target });
    assert.equal(again.counts.same, 1);
  });

  it("copies when told to", async () => {
    const { source, target } = await setup();
    await installBundle({ sourceDir: source, files: ["01001.png"], targetDir: target, copy: true });
    const [a, b] = await Promise.all([
      fs.stat(path.join(source, "01001.png")),
      fs.stat(path.join(target, "01001.png")),
    ]);
    assert.notEqual(a.ino, b.ino);
  });

  it("adopts an identical file it didn't place, and keeps a different one unless forced", async () => {
    const { source, target } = await setup();
    await writeFiles(target, { "01001.png": "one", "01002.png": "my new scan" });
    const files = ["01001.png", "01002.png"];
    const { counts } = await installBundle({ sourceDir: source, files, targetDir: target, copy: true });
    assert.equal(counts.same, 1);
    assert.deepEqual(counts.kept, ["01002.png"]);
    assert.equal(await fs.readFile(path.join(target, "01002.png"), "utf8"), "my new scan");
    await installBundle({ sourceDir: source, files, targetDir: target, force: true });
    assert.equal(await fs.readFile(path.join(target, "01002.png"), "utf8"), "two");
  });

  it("replaces its own untouched file on an update and removes the ones the new version dropped", async () => {
    const { source, target } = await setup();
    const first = await installBundle({
      sourceDir: source,
      files: ["01001.png", "01002.png"],
      targetDir: target,
      copy: true,
    });
    const next = await temp();
    await writeFiles(next, { "01001.png": "one, rescanned" });
    const { counts } = await installBundle({
      sourceDir: next,
      files: ["01001.png"],
      targetDir: target,
      previousFiles: first.record,
      copy: true,
    });
    assert.equal(counts.installed, 1);
    assert.equal(counts.removed, 1);
    assert.equal(await fs.readFile(path.join(target, "01001.png"), "utf8"), "one, rescanned");
    await assert.rejects(fs.stat(path.join(target, "01002.png")), { code: "ENOENT" });
  });

  it("keeps a dropped file that was edited since it was placed", async () => {
    const { source, target } = await setup();
    const first = await installBundle({ sourceDir: source, files: ["01002.png"], targetDir: target, copy: true });
    await fs.writeFile(path.join(target, "01002.png"), "edited locally");
    const { counts } = await installBundle({
      sourceDir: source,
      files: [],
      targetDir: target,
      previousFiles: first.record,
    });
    assert.equal(counts.removed, 0);
    assert.equal(await fs.readFile(path.join(target, "01002.png"), "utf8"), "edited locally");
  });
});

describe("more install rules", () => {
  it("leaves a dropped file alone when another bundle owns it now (a pack prefix moved)", async () => {
    const source = await temp();
    await writeFiles(source, { "04001.png": "trors" });
    const target = await temp();
    const first = await installBundle({ sourceDir: source, files: ["04001.png"], targetDir: target, copy: true });
    const { counts } = await installBundle({
      sourceDir: source,
      files: [],
      targetDir: target,
      previousFiles: first.record,
      ownedElsewhere: (rel) => rel.startsWith("04"),
    });
    assert.equal(counts.removed, 0);
    assert.equal(await fs.readFile(path.join(target, "04001.png"), "utf8"), "trors");
  });

  it("tells a hard link from a copy", async () => {
    const dir = await temp();
    await writeFiles(dir, { "a.png": "x" });
    await fs.link(path.join(dir, "a.png"), path.join(dir, "b.png"));
    await fs.copyFile(path.join(dir, "a.png"), path.join(dir, "c.png"));
    assert.equal(await sameFile(path.join(dir, "a.png"), path.join(dir, "b.png")), true);
    assert.equal(await sameFile(path.join(dir, "a.png"), path.join(dir, "c.png")), false);
  });

  it("starts over from an unreadable state file, and writes it whole", async () => {
    const root = await temp();
    await writeFiles(root, { "assets/.fetched.json": '{"bundles": {"a": ' });
    assert.deepEqual(await readState(root), { bundles: {} });
    await writeState(root, { bundles: { a: { sha256: SHA } } });
    assert.equal((await readState(root)).bundles.a.sha256, SHA);
    assert.deepEqual(await fs.readdir(path.join(root, "assets")), [".fetched.json"]);
  });
});

describe("the shared cache's unpacked bundles", () => {
  async function zipOf(files) {
    const base = await temp();
    await writeFiles(base, files);
    const zip = path.join(await temp(), "b.zip");
    await writeZip(base, Object.keys(files), zip);
    return zip;
  }

  it("unpacks once and is whole afterwards", async () => {
    const zip = await zipOf({ "01001.png": "one", "sub/x.mp3": "two" });
    const dir = path.join(await temp(), SHA);
    assert.equal(await readUnpacked(dir), undefined);
    assert.deepEqual(await unpackInto(zip, dir), ["01001.png", "sub/x.mp3"]);
    assert.deepEqual(await readUnpacked(dir), ["01001.png", "sub/x.mp3"]);
    assert.deepEqual(await unpackInto(zip, dir), ["01001.png", "sub/x.mp3"]);
    assert.deepEqual((await fs.readdir(path.dirname(dir))).sort(), [SHA]);
  });

  it("notices a cached file rewritten in place through a checkout's hard link, and unpacks it again", async () => {
    const zip = await zipOf({ "01001.png": "one" });
    const dir = path.join(await temp(), SHA);
    await unpackInto(zip, dir);
    const checkout = await temp();
    await installBundle({ sourceDir: dir, files: ["01001.png"], targetDir: checkout });
    await new Promise((resolve) => setTimeout(resolve, 20));
    await fs.writeFile(path.join(checkout, "01001.png"), "edited in place"); // the same inode as the cache's
    assert.equal(await fs.readFile(path.join(dir, "01001.png"), "utf8"), "edited in place");
    assert.equal(await readUnpacked(dir), undefined);
    await unpackInto(zip, dir);
    assert.equal(await fs.readFile(path.join(dir, "01001.png"), "utf8"), "one");
    assert.equal(await sameFile(path.join(dir, "01001.png"), path.join(checkout, "01001.png")), false);
  });

  it("survives two checkouts unpacking the same bundle at once", async () => {
    const zip = await zipOf({ "a.png": "a", "b.png": "b" });
    const dir = path.join(await temp(), SHA);
    const results = await Promise.all([unpackInto(zip, dir), unpackInto(zip, dir)]);
    assert.deepEqual(results, [
      ["a.png", "b.png"],
      ["a.png", "b.png"],
    ]);
    assert.deepEqual(await readUnpacked(dir), ["a.png", "b.png"]);
  });
});

describe("incoming/", () => {
  it("sends each file to the bundle that owns its path", () => {
    const { files, errors } = mapIncoming(manifest, [
      ".gitkeep",
      "assets/card-art/bundles/cards/03001a.png",
      "music/title/new-theme.mp3",
    ]);
    assert.deepEqual(errors, []);
    assert.deepEqual(
      files.map((f) => [f.rel, f.bundle.name]),
      [
        ["assets/card-art/bundles/cards/03001a.png", "card-art-wave1"],
        ["music/title/new-theme.mp3", "music-title"],
      ],
    );
  });

  it("refuses what no bundle would take: other files, unknown folders, a pack prefix no bundle lists", () => {
    const { files, errors } = mapIncoming(manifest, [
      "music/title/notes.txt",
      "sounds/boom.mp3",
      "assets/card-art/bundles/cards/63001a.png",
      "artifacts/qa/shot.png",
    ]);
    assert.equal(files.length, 0);
    assert.equal(errors.length, 4);
    assert.match(errors[0], /not a media file/);
    assert.match(errors[2], /new pack prefix/);
  });

  it("has the previews carry their media only for what the app would download but can't yet", async () => {
    const real = await readManifest(path.resolve(import.meta.dirname, "..", ".."));
    const preview = (...rels) => previewMedia(real, [".gitkeep", ...rels]);
    assert.deepEqual(preview(), { full: false, note: "" });
    // Built into every installer, or never in the app.
    assert.deepEqual(preview("art/title/new.png", "music/soundtrack/new.mp3"), { full: false, note: "" });
    for (const rel of ["assets/card-art/bundles/cards/01001a.png", "music/title/new.mp3", "art/heroes/x/new.png"]) {
      assert.equal(preview(rel).full, true, rel);
      assert.match(preview(rel).note, /^, with its media inside/);
    }
    // A bundle the same pull request adds, with nothing of it packed yet.
    const added = { name: "art-new", kind: "media", group: "art", dir: "art/new" };
    assert.equal(previewMedia({ ...real, bundles: [...real.bundles, added] }, ["art/new/x.webp"]).full, true);
    const spanish = preview("assets/card-art-locales/es/bundles/cards/01001a.png");
    assert.equal(spanish.full, false);
    assert.match(spanish.note, /^, without the new Spanish card scans/);
    const v2 = {
      ...real,
      bundles: [
        ...real.bundles.filter((b) => !b.group.endsWith("-v2")),
        {
          name: "card-art-v2",
          kind: "media",
          group: "card-art-v2",
          dir: "assets/card-art/bundles/cards-v2",
          sha256: SHA,
        },
      ],
    };
    const scan = previewMedia(v2, ["assets/card-art/bundles/cards-v2/01001a.png"]);
    assert.equal(scan.full, false);
    assert.match(scan.note, /^, without the new version 2 card scans/);
    // A full preview carries the English ones.
    const both = previewMedia(v2, ["assets/card-art/bundles/cards-v2/01001a.png", "music/title/new.mp3"]);
    assert.equal(both.full, true);
    assert.doesNotMatch(both.note, /version 2/);
  });

  it("puts everything the app downloads for a language in its all-media file, and nothing else", async () => {
    const real = await readManifest(path.resolve(import.meta.dirname, "..", ".."));
    const names = (lang) => allMediaBundles(real, lang).map((b) => b.name);
    for (const lang of ["en", "es"]) {
      assert.ok(names(lang).includes("card-art-promos"));
      assert.ok(names(lang).includes("music-title") && names(lang).includes("art-heroes"));
      for (const never of ["music-soundtrack", "art-title", "artifacts"]) assert.ok(!names(lang).includes(never));
    }
    assert.ok(names("en").includes("card-art-core") && !names("en").some((n) => n.startsWith("card-art-es")));
    assert.ok(!names("es").includes("card-art-core"));
    assert.ok(names("es").includes("card-art-es") && names("es").includes("card-art-es-fill"));
    assert.throws(() => allMediaBundles(real, "fr"));
  });

  it("copies a file into place without writing through a hard link", async () => {
    const root = await temp();
    await writeFiles(root, { "incoming/music/title/a.mp3": "new", "cache/a.mp3": "old" });
    await fs.mkdir(path.join(root, "music", "title"), { recursive: true });
    await fs.link(path.join(root, "cache", "a.mp3"), path.join(root, "music", "title", "a.mp3"));
    await placeIncoming(root, mapIncoming(manifest, ["music/title/a.mp3"]).files);
    assert.equal(await fs.readFile(path.join(root, "music", "title", "a.mp3"), "utf8"), "new");
    assert.equal(await fs.readFile(path.join(root, "cache", "a.mp3"), "utf8"), "old");
  });
});
