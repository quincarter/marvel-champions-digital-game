import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unzipSync } from "fflate";
import type { PackManifest } from "@mc/content";
import { assemblePack, buildPack, loadPackSource, PackBuildError } from "./build.js";
import { TINY_PACK_DIR } from "./fixtures/load.js";
import { buildPreview } from "./preview.js";
import { readPackInput, validatePack } from "./validate.js";

const dirs: string[] = [];
const tmp = (): string => {
  const dir = mkdtempSync(join(tmpdir(), "mc-pack-"));
  dirs.push(dir);
  return dir;
};
afterAll(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

describe("buildPack", () => {
  it("builds the same zip bytes twice", async () => {
    const a = await buildPack(TINY_PACK_DIR, tmp());
    const b = await buildPack(TINY_PACK_DIR, tmp());
    expect(a.zipSha256).toBe(b.zipSha256);
    expect(readFileSync(a.zipPath).equals(readFileSync(b.zipPath))).toBe(true);
    expect(a.zipPath.endsWith("tiny-pack-1.0.0.zip")).toBe(true);
  });

  it("fills in the manifest", async () => {
    const { manifest } = await buildPack(TINY_PACK_DIR, tmp());
    expect(manifest.schema).toBe(1);
    expect(manifest.requires.dslFeatures).toContain("effect:thwart");
    const paths = manifest.files.map((f) => f.path);
    expect(paths).toEqual([...paths].sort());
    expect(paths).toEqual(
      expect.arrayContaining([
        "data/cards.json",
        "data/abilities.json",
        "data/decks.json",
        "CREDITS.md",
        "PERMISSION.md",
      ]),
    );
    expect(manifest.totalBytes).toBe(manifest.files.reduce((sum, f) => sum + f.bytes, 0));
  });

  it("validates when read back from the zip", async () => {
    const result = await buildPack(TINY_PACK_DIR, tmp());
    const entries = unzipSync(new Uint8Array(readFileSync(result.zipPath)));
    const manifest = JSON.parse(new TextDecoder().decode(entries["pack.json"])) as PackManifest;
    const files = new Map(Object.entries(entries).filter(([path]) => path !== "pack.json"));
    expect(validatePack(readPackInput(manifest, files))).toEqual([]);
  });

  it("writes the same manifest to pack.json", async () => {
    const out = tmp();
    const { manifest } = await buildPack(TINY_PACK_DIR, out);
    expect(JSON.parse(readFileSync(join(out, "pack.json"), "utf8"))).toEqual(manifest);
  });

  it("keeps a declared setting in the built manifest", async () => {
    const settings = [
      { id: "hard-mode", kind: "toggle", default: false, label: { en: "Hard mode", es: "Modo difícil" } },
    ] as const;
    const source = await loadPackSource(TINY_PACK_DIR);
    const built = assemblePack({ ...source, author: { ...source.author, settings } });
    expect(built.manifest.settings).toEqual(settings);
    expect(validatePack(built)).toEqual([]);
  });

  it("carries pictureCredits into the built manifest", async () => {
    const pictureCredits = { "villain-wins": { "x.tiny-pack.01": "Sub-Mariner #1 (Marvel, 1968)" } };
    const source = await loadPackSource(TINY_PACK_DIR);
    const built = assemblePack({ ...source, author: { ...source.author, pictureCredits } });
    expect(built.manifest.pictureCredits).toEqual(pictureCredits);
    expect(validatePack(built)).toEqual([]);
  });

  it("carries links into the built manifest and the preview the store page reads", async () => {
    const links = [{ label: "Discord thread", url: "https://discord.com/channels/1/2", lang: "en" }] as const;
    const source = await loadPackSource(TINY_PACK_DIR);
    const built = assemblePack({ ...source, author: { ...source.author, links } });
    expect(built.manifest.links).toEqual(links);
    expect(buildPreview(built).preview.links).toEqual(links);
    expect(validatePack(built)).toEqual([]);
  });

  it("carries malformed links into the built manifest, an empty value too, so validation sees them", async () => {
    const source = await loadPackSource(TINY_PACK_DIR);
    for (const bad of [null, "", 0, false]) {
      const author = { ...source.author, links: bad } as unknown as typeof source.author;
      const problems = validatePack(assemblePack({ ...source, author }));
      expect(problems).toContainEqual({ path: "pack.json links", message: "must be a list of { label, url }" });
    }
  });

  it("carries includes into the built manifest, a malformed one too, so validation sees it", async () => {
    const source = await loadPackSource(TINY_PACK_DIR);
    const good = assemblePack({ ...source, author: { ...source.author, includes: { packs: ["other-pack"] } } });
    expect(good.manifest.includes).toEqual({ packs: ["other-pack"] });
    expect(validatePack(good)).toEqual([]);
    for (const bad of [null, false]) {
      const author = { ...source.author, includes: bad } as unknown as typeof source.author;
      const built = assemblePack({ ...source, author });
      expect(built.manifest).toHaveProperty("includes", bad);
      expect(validatePack(built).map((one) => one.message)).toContain("must be a non-empty list of pack ids");
    }
  });

  it("refuses a pack that fails validation", async () => {
    await expect(buildPack(TINY_PACK_DIR, tmp(), { supportedFeatures: [] })).rejects.toBeInstanceOf(PackBuildError);
  });
});
