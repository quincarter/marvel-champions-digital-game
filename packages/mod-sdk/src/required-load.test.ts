import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { PLAYABLE_CARDS } from "@mc/content";
import { EXIT_OK, EXIT_PACK_PROBLEM, runCli } from "./cli.js";
import { TINY_PACK_DIR } from "./fixtures/load.js";
import { scenarioWithPacks } from "./game.js";
import { packModuleImporter } from "./loader.js";
import { loadPackAt, requiredPackIds, untar } from "./required-load.js";
import { baseStarterDeckIds, requiredPackConflicts } from "./required-packs.js";

// `mc-pack validate|test|build` with the packs a pack requires (issue #1222): `other-pack` is the tiny fixture pack
// renamed, with its event made a Justice card; `tiny-pack` requires it and puts that event in its precon.

const dirs: string[] = [];
const tmp = (): string => {
  const dir = mkdtempSync(join(tmpdir(), "mc-pack-req-"));
  dirs.push(dir);
  return dir;
};
afterAll(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const abilitiesOf = (
  id: string,
): string => `import { definePackAbilities, heroAction, thwartAScheme } from "@mc/mod-sdk";
export default definePackAbilities({
  "x.${id}.02.test-rally-action": heroAction({ label: "thwart" }, thwartAScheme(2)),
});
`;

/** Copies the tiny pack into `dir`, every `tiny-pack` in names and contents swapped for `id`. */
function copyRenamed(from: string, dir: string, id: string): void {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(from)) {
    const source = join(from, name);
    const target = join(dir, name.replaceAll("tiny-pack", id));
    if (statSync(source).isDirectory()) copyRenamed(source, target, id);
    else if (/\.(json|md)$/.test(name))
      writeFileSync(target, readFileSync(source, "utf8").replaceAll("tiny-pack", id).replaceAll("Tiny Pack", "Other"));
    else cpSync(source, target);
  }
}

const editJson = (path: string, edit: (value: any) => void): void => {
  const value = JSON.parse(readFileSync(path, "utf8"));
  edit(value);
  writeFileSync(path, JSON.stringify(value, null, 2));
};

/** The required pack, `other-pack`, in `dir`: its event x.other-pack.02 is a Justice card any Justice deck may hold. */
function otherPack(dir: string): string {
  copyRenamed(TINY_PACK_DIR, dir, "other-pack");
  writeFileSync(join(dir, "abilities", "index.ts"), abilitiesOf("other-pack"));
  editJson(join(dir, "cards", "x.other-pack.02.json"), (card) => (card.aspect = "justice"));
  return dir;
}

/** The pack that requires `other-pack`, in `dir`, with one copy of x.other-pack.02 in its precon. */
function dependentPack(dir: string): string {
  cpSync(TINY_PACK_DIR, dir, { recursive: true });
  writeFileSync(join(dir, "abilities", "index.ts"), abilitiesOf("tiny-pack"));
  editJson(join(dir, "pack.json"), (manifest) => (manifest.requires.packs = ["other-pack"]));
  editJson(join(dir, "decks", "tiny-pack-precon.json"), (deck) =>
    deck.cards.push({ cardId: "x.other-pack.02", quantity: 1 }),
  );
  return dir;
}

/** A tar entry for `tgzOf`'s `extra`: a path, a body and a type flag (`0` a file, `2` a symlink). */
interface TarEntry {
  readonly path: string;
  readonly body: string;
  readonly type: string;
  readonly link?: string;
}

/**
 * A gzipped tar of the folder `dir`, its files under `prefix` (as `npm pack` puts them under `package/`), then the
 * `extra` entries as written.
 */
function tgzOf(dir: string, prefix: string, extra: readonly TarEntry[] = []): Uint8Array {
  const blocks: Uint8Array[] = [];
  const entry = (path: string, body: Uint8Array, type: string, link = ""): void => {
    const header = new Uint8Array(512);
    header.set(new TextEncoder().encode(path), 0);
    header.set(new TextEncoder().encode(body.length.toString(8).padStart(11, "0")), 124);
    header[156] = type.charCodeAt(0);
    header.set(new TextEncoder().encode(link), 157);
    blocks.push(header, body, new Uint8Array((512 - (body.length % 512)) % 512));
  };
  const walk = (at: string, rel: string): void => {
    for (const name of readdirSync(at)) {
      const full = join(at, name);
      const path = rel ? `${rel}/${name}` : name;
      if (statSync(full).isDirectory()) walk(full, path);
      else entry(path, new Uint8Array(readFileSync(full)), "0");
    }
  };
  walk(dir, prefix);
  for (const e of extra) entry(e.path, new TextEncoder().encode(e.body), e.type, e.link);
  blocks.push(new Uint8Array(1024));
  const out = new Uint8Array(blocks.reduce((n, b) => n + b.length, 0));
  let at = 0;
  for (const block of blocks) {
    out.set(block, at);
    at += block.length;
  }
  return gzipSync(out);
}

async function cli(...argv: string[]): Promise<{ code: number; out: string; err: string }> {
  const out: string[] = [];
  const err: string[] = [];
  const code = await runCli(argv, { out: (l) => out.push(l), err: (l) => err.push(l) });
  return { code, out: out.join("\n"), err: err.join("\n") };
}

describe("mc-pack with required packs (requires.packs)", () => {
  it("fails when the required pack is not found, naming it and the places it looked", async () => {
    const root = tmp();
    const dir = dependentPack(join(root, "tiny-pack"));
    const run = await cli("validate", dir, "--skip-typecheck");
    expect(run.code).toBe(EXIT_PACK_PROBLEM);
    expect(run.err).toContain('tiny-pack requires pack "other-pack", which was not found');
    expect(run.err).toContain("no --with packs given");
    expect(run.err).toContain(join(root, "other-pack"));
    expect((await cli("test", dir, "--games", "1")).err).toContain('requires pack "other-pack"');
    expect((await cli("build", dir, "--out", tmp())).err).toContain('requires pack "other-pack"');
  });

  it("finds the required pack in the sibling folder ../<id>/ and validates against its cards", async () => {
    const root = tmp();
    otherPack(join(root, "other-pack"));
    const dir = dependentPack(join(root, "tiny-pack"));
    const run = await cli("validate", dir, "--skip-typecheck");
    expect(run.err).toBe("");
    expect(run.code).toBe(EXIT_OK);
    expect(run.out).toMatch(/with other-pack@1\.0\.0/);
    expect(run.out).toMatch(/tiny-pack@1\.0\.0: valid/);
  });

  it("takes the required pack from --with (a source folder, a .tgz, a built .zip), and names a --with no pack needs", async () => {
    const elsewhere = otherPack(join(tmp(), "somewhere-else"));
    const dir = dependentPack(join(tmp(), "tiny-pack"));
    expect((await cli("validate", dir, "--skip-typecheck", "--with", elsewhere)).code).toBe(EXIT_OK);

    const tgz = join(tmp(), "other-pack.tgz");
    writeFileSync(tgz, tgzOf(elsewhere, "package"));
    const fromTgz = await cli("validate", dir, "--skip-typecheck", `--with=${tgz}`);
    expect(fromTgz.err).toBe("");
    expect(fromTgz.code).toBe(EXIT_OK);

    const built = tmp();
    expect((await cli("build", elsewhere, "--out", built)).code).toBe(EXIT_OK);
    const zip = join(built, "other-pack-1.0.0.zip");
    expect((await cli("validate", dir, "--skip-typecheck", "--with", zip)).code).toBe(EXIT_OK);
    // The built folder itself works too.
    expect((await cli("validate", dir, "--skip-typecheck", "--with", built)).code).toBe(EXIT_OK);

    const third = join(tmp(), "third-pack");
    copyRenamed(TINY_PACK_DIR, third, "third-pack");
    writeFileSync(join(third, "abilities", "index.ts"), abilitiesOf("third-pack"));
    const unused = await cli("validate", dir, "--skip-typecheck", "--with", zip, "--with", third);
    expect(unused.code).toBe(EXIT_OK);
    expect(unused.out).toMatch(/note: --with .*third-pack is not a pack tiny-pack requires/);
  }, 120_000);

  it("without the required pack, the card it names is unknown", async () => {
    const dir = dependentPack(join(tmp(), "tiny-pack"));
    editJson(join(dir, "pack.json"), (manifest) => (manifest.requires.packs = []));
    const run = await cli("validate", dir, "--skip-typecheck");
    expect(run.code).toBe(EXIT_PACK_PROBLEM);
    expect(run.err).toMatch(/x\.other-pack\.02/);
  });

  it("builds and plays smoke games with the required pack installed", async () => {
    const root = tmp();
    otherPack(join(root, "other-pack"));
    const dir = dependentPack(join(root, "tiny-pack"));
    // A legal precon: the pack's cards, the required pack's event, and Core Justice and basic cards up to 45 (some of them, permanent ones, do not count).
    editJson(join(dir, "decks", "tiny-pack-precon.json"), (deck) => {
      let count = 4;
      deck.cards = deck.cards.filter((entry: { cardId: string }) => entry.cardId !== "01058");
      count -= 1;
      for (const card of PLAYABLE_CARDS) {
        if (count >= 45) break;
        const aspect = "aspect" in card ? card.aspect : undefined;
        if (!String(card.id).startsWith("01") || (aspect !== "justice" && aspect !== "basic")) continue;
        if (!["ally", "event", "support", "upgrade", "resource"].includes(card.type)) continue;
        const quantity = Math.min("deckLimit" in card ? card.deckLimit : 1, 45 - count);
        deck.cards.push({ cardId: card.id, quantity });
        count += quantity;
      }
    });
    const built = await cli("build", dir, "--out", tmp());
    expect(built.err).toBe("");
    expect(built.code).toBe(EXIT_OK);
    const run = await cli("test", dir, "--games", "1");
    expect(run.err).toBe("");
    expect(run.code).toBe(EXIT_OK);
    expect(run.out).toMatch(/all 1 game\(s\) passed/);
  }, 120_000);

  it("refuses a sibling folder that holds a different pack", async () => {
    const root = tmp();
    otherPack(join(root, "elsewhere"));
    cpSync(join(root, "elsewhere"), join(root, "other-pack"), { recursive: true });
    editJson(join(root, "other-pack", "pack.json"), (manifest) => (manifest.id = "third-pack"));
    const dir = dependentPack(join(root, "tiny-pack"));
    const run = await cli("validate", dir, "--skip-typecheck");
    expect(run.code).toBe(EXIT_PACK_PROBLEM);
    expect(run.err).toMatch(/requires pack "other-pack", but .* is pack "third-pack"/);
  });

  it("untar reads ustar prefixes and pax paths", () => {
    const header = (name: string, size: number, type: string, prefix = ""): Uint8Array => {
      const h = new Uint8Array(512);
      h.set(new TextEncoder().encode(name), 0);
      h.set(new TextEncoder().encode(size.toString(8).padStart(11, "0")), 124);
      h[156] = type.charCodeAt(0);
      h.set(new TextEncoder().encode(prefix), 345);
      return h;
    };
    const pad = (body: Uint8Array): Uint8Array => {
      const out = new Uint8Array(Math.ceil(body.length / 512) * 512);
      out.set(body);
      return out;
    };
    const pax = new TextEncoder().encode("28 path=package/long/a.json\n");
    const tar = [
      header("a.json", 2, "0", "package"),
      pad(new TextEncoder().encode("{}")),
      header("PaxHeader", pax.length, "x"),
      pad(pax),
      header("ignored", 1, "0"),
      pad(new TextEncoder().encode("1")),
      new Uint8Array(1024),
    ];
    const bytes = new Uint8Array(tar.reduce((n, b) => n + b.length, 0));
    let at = 0;
    for (const block of tar) {
      bytes.set(block, at);
      at += block.length;
    }
    expect([...untar(bytes).keys()]).toEqual(["package/a.json", "package/long/a.json"]);
  });
});

const SAMPLE_SCENARIO_DIR = fileURLToPath(new URL("../../../content-packs/sample-scenario", import.meta.url));

/** The sample scenario pack copied into `dir` as pack `id`, without its campaign (to keep the smoke run short). */
function scenarioPack(dir: string, id: string): string {
  mkdirSync(dir, { recursive: true });
  const copy = (from: string, to: string): void => {
    mkdirSync(to, { recursive: true });
    for (const name of readdirSync(from)) {
      if (name === "campaigns") continue;
      const source = join(from, name);
      const target = join(to, name.replaceAll("sample-scenario", id));
      if (statSync(source).isDirectory()) copy(source, target);
      else writeFileSync(target, readFileSync(source, "utf8").replaceAll("sample-scenario", id));
    }
  };
  copy(SAMPLE_SCENARIO_DIR, dir);
  return dir;
}

const GRANTED = {
  by: "Test Author",
  status: "granted",
  date: "2026-11-05",
  evidence: "https://example.invalid/dm",
  scope: "inclusion",
  languages: ["en"],
};

describe("mc-pack with required packs: the issue's acceptance case and the safety paths", () => {
  it("a scenario recommending a required pack's modular set passes validate --publish and test, and is dealt that set", async () => {
    const root = tmp();
    scenarioPack(join(root, "gear-box"), "gear-box");
    const dir = scenarioPack(join(root, "clock-tower"), "clock-tower");
    editJson(join(dir, "pack.json"), (manifest) => {
      manifest.requires.packs = ["gear-box"];
      manifest.permission = GRANTED;
    });
    editJson(join(dir, "scenarios", "clock-tower-clockwork.json"), (scenario) => {
      scenario.recommendedModularSetIds = ["gear-box-gears"];
    });

    const validated = await cli("validate", dir, "--publish", "--skip-typecheck");
    expect(validated.err).toBe("");
    expect(validated.code).toBe(EXIT_OK);
    // Without the required pack, the set is unknown.
    editJson(join(dir, "pack.json"), (manifest) => (manifest.requires.packs = []));
    const without = await cli("validate", dir, "--skip-typecheck");
    expect(without.code).toBe(EXIT_PACK_PROBLEM);
    expect(without.err).toMatch(/"gear-box-gears" is in neither/);
    editJson(join(dir, "pack.json"), (manifest) => (manifest.requires.packs = ["gear-box"]));

    const tested = await cli("test", dir, "--games", "1");
    expect(tested.err).toBe("");
    expect(tested.code).toBe(EXIT_OK);
    expect(tested.out).toMatch(/at clock-tower-clockwork/);

    // The set the smoke game deals: the same setup `mc-pack test` builds, with the required pack installed.
    const importModule = packModuleImporter();
    const required = await loadPackAt(join(root, "gear-box"), { importModule });
    const pack = await loadPackAt(dir, { importModule });
    const config = scenarioWithPacks(
      "clock-tower-clockwork",
      { players: [{ starterDeckId: "core-spider-man-justice" }], seed: 1, difficulty: "standard" },
      [required, pack],
    );
    const gears = required.cards
      .filter((card) => ((card as { encounterSetIds?: string[] }).encounterSetIds ?? []).includes("gear-box-gears"))
      .map((card) => String(card.id));
    expect(gears.length).toBeGreaterThan(0);
    const dealt = (config.encounterDeck ?? []).map(String);
    for (const id of gears) expect(dealt).toContain(id);
    // The pack's own Gears set is not the recommendation any more, so it is not dealt.
    expect(dealt.some((id) => id.startsWith("x.clock-tower.08") || id.startsWith("x.clock-tower.09"))).toBe(false);
  }, 180_000);

  it("never turns a malformed requires.packs entry into a path, and leaves it to validation", async () => {
    const root = tmp();
    const dir = dependentPack(join(root, "tiny-pack"));
    // A pack folder ../../evil would be loaded (and its abilities run) if the entry were used as a path.
    mkdirSync(join(root, "evil"), { recursive: true });
    editJson(join(dir, "pack.json"), (manifest) => (manifest.requires.packs = ["../../evil", 5, "tiny-pack"]));
    const run = await cli("validate", dir, "--skip-typecheck");
    expect(run.code).toBe(EXIT_PACK_PROBLEM);
    expect(run.err).toMatch(/requires\.packs: must be a list of pack ids/);
    expect(run.err).not.toMatch(/requires pack|TypeError|loop/);
    expect(requiredPackIds(["../../evil", 5, "tiny-pack", "ok-pack", "ok-pack"], "tiny-pack")).toEqual(["ok-pack"]);
    expect(requiredPackIds("abc", "tiny-pack")).toEqual([]);
  });

  it("ignores a required pack's own requires.packs that is not a list", async () => {
    const root = tmp();
    otherPack(join(root, "other-pack"));
    editJson(join(root, "other-pack", "pack.json"), (manifest) => (manifest.requires.packs = "abc"));
    const dir = dependentPack(join(root, "tiny-pack"));
    const run = await cli("validate", dir, "--skip-typecheck");
    expect(run.err).toBe("");
    expect(run.code).toBe(EXIT_OK);
  });

  it("reports packs that require each other through sibling folders as a loop", async () => {
    const root = tmp();
    otherPack(join(root, "other-pack"));
    editJson(join(root, "other-pack", "pack.json"), (manifest) => (manifest.requires.packs = ["tiny-pack"]));
    const dir = dependentPack(join(root, "tiny-pack"));
    const run = await cli("validate", dir, "--skip-typecheck");
    expect(run.code).toBe(EXIT_PACK_PROBLEM);
    expect(run.err).toContain("packs require each other in a loop: tiny-pack -> other-pack -> tiny-pack");
  });

  it("refuses two --with packs with the same id", async () => {
    const a = otherPack(join(tmp(), "a"));
    const b = otherPack(join(tmp(), "b"));
    const dir = dependentPack(join(tmp(), "tiny-pack"));
    const run = await cli("validate", dir, "--skip-typecheck", "--with", a, "--with", b);
    expect(run.code).toBe(EXIT_PACK_PROBLEM);
    expect(run.err).toMatch(/--with .*b and --with .*a are both pack "other-pack"/);
  });

  it("refuses a .tgz with a ../ entry, skips its symlinks, and leaves no temp folder behind", async () => {
    const before = new Set(readdirSync(tmpdir()).filter((name) => name.startsWith("mc-pack-with-")));
    const leftovers = (): string[] =>
      readdirSync(tmpdir()).filter((name) => name.startsWith("mc-pack-with-") && !before.has(name));
    const source = otherPack(join(tmp(), "other-pack"));
    const dir = dependentPack(join(tmp(), "tiny-pack"));

    const escaping = join(tmp(), "escaping.tgz");
    writeFileSync(escaping, tgzOf(source, "package", [{ path: "package/../../x", body: "!", type: "0" }]));
    const refused = await cli("validate", dir, "--skip-typecheck", "--with", escaping);
    expect(refused.code).toBe(EXIT_PACK_PROBLEM);
    expect(refused.err).toMatch(/unsafe path "package\/\.\.\/\.\.\/x"/);
    expect(leftovers()).toEqual([]);

    const linked = join(tmp(), "linked.tgz");
    writeFileSync(
      linked,
      tgzOf(source, "package", [{ path: "package/art/up", body: "", type: "2", link: "../../.." }]),
    );
    const ok = await cli("validate", dir, "--skip-typecheck", "--with", linked);
    expect(ok.err).toBe("");
    expect(ok.code).toBe(EXIT_OK);
    expect(leftovers()).toEqual([]);
  });

  it("untar refuses a truncated archive or a size that is not octal", () => {
    const header = new Uint8Array(512);
    header.set(new TextEncoder().encode("a.json"), 0);
    header.set(new TextEncoder().encode("00000001000"), 124);
    header[156] = "0".charCodeAt(0);
    expect(() => untar(header)).toThrow(/truncated archive/);
    header.set(new TextEncoder().encode("0000000009x"), 124);
    expect(() => untar(header)).toThrow(/truncated archive/);
  });
});

describe("mc-pack with required packs: what the game's loader would refuse", () => {
  it("reports a required pack that requires itself (A -> B -> B) as a loop in validate, build and test", async () => {
    const root = tmp();
    otherPack(join(root, "other-pack"));
    editJson(join(root, "other-pack", "pack.json"), (manifest) => (manifest.requires.packs = ["other-pack"]));
    const dir = dependentPack(join(root, "tiny-pack"));
    for (const argv of [
      ["validate", dir, "--skip-typecheck"],
      ["build", dir, "--out", tmp()],
      ["test", dir, "--games", "1"],
    ]) {
      const run = await cli(...argv);
      expect(run.code).toBe(EXIT_PACK_PROBLEM);
      expect(run.err).toContain("packs require each other in a loop: tiny-pack -> other-pack -> other-pack");
    }
  });

  it("refuses a precon deck id a required pack already has, when the two packs' prefixes overlap", async () => {
    // Pack `ff` has deck `ff-doom-precon`; pack `ff-doom` requires `ff` and has `ff-doom-precon` too. Each passes its
    // own prefix check, but the game gives the id to `ff` and skips `ff-doom`.
    const root = tmp();
    const ff = join(root, "ff");
    copyRenamed(TINY_PACK_DIR, ff, "ff");
    writeFileSync(join(ff, "abilities", "index.ts"), abilitiesOf("ff"));
    editJson(join(ff, "decks", "ff-precon.json"), (deck) => (deck.id = "ff-doom-precon"));
    const dir = join(root, "ff-doom");
    copyRenamed(TINY_PACK_DIR, dir, "ff-doom");
    writeFileSync(join(dir, "abilities", "index.ts"), abilitiesOf("ff-doom"));
    editJson(join(dir, "pack.json"), (manifest) => (manifest.requires.packs = ["ff"]));

    const message = /decks\/ff-doom-precon: deck id "ff-doom-precon" is also a deck of required pack "ff"/;
    const validated = await cli("validate", dir, "--skip-typecheck");
    expect(validated.code).toBe(EXIT_PACK_PROBLEM);
    expect(validated.err).toMatch(message);
    const built = await cli("build", dir, "--out", tmp());
    expect(built.code).toBe(EXIT_PACK_PROBLEM);
    expect(built.err).toMatch(message);
    const tested = await cli("test", dir, "--games", "1");
    expect(tested.code).toBe(EXIT_PACK_PROBLEM);
    expect(tested.err).toMatch(message);

    // Renamed, it passes.
    editJson(join(dir, "decks", "ff-doom-precon.json"), (deck) => (deck.id = "ff-doom-justice"));
    expect((await cli("validate", dir, "--skip-typecheck")).code).toBe(EXIT_OK);
  });

  it("checks scenario and encounter set ids across packs, between two required packs too, and lets base deck ids through", () => {
    const pack = (id: string, decks: string[], scenarios: string[] = [], sets: string[] = []) => ({
      manifest: { id },
      decks: decks.map((deckId) => ({ id: deckId })),
      scenarios: scenarios.map((scenarioId) => ({ id: scenarioId })),
      encounterSets: sets.map((setId) => ({ id: setId })),
    });
    const issues = requiredPackConflicts(
      pack("ff-doom", ["core-spider-man-justice"], ["ff-doom-lab"], ["ff-doom-bots"]),
      [
        pack("ff", ["core-spider-man-justice"], ["ff-doom-lab"], ["ff-doom-bots"]),
        pack("ff-two", [], [], ["ff-doom-bots"]),
      ],
    ).map((issue) => `${issue.path}: ${issue.message}`);
    expect(baseStarterDeckIds().has("core-spider-man-justice")).toBe(true);
    expect(issues).toEqual([
      'scenarios/ff-doom-lab: scenario id "ff-doom-lab" is also a scenario of required pack "ff": the game would refuse this pack',
      'pack.json requires.packs: required packs "ff" and "ff-two" both have encounter set "ff-doom-bots": the game loads only the first of them',
      'encounter-sets/ff-doom-bots: encounter set id "ff-doom-bots" is also an encounter set of required pack "ff": the game would refuse this pack',
    ]);
  });
});
