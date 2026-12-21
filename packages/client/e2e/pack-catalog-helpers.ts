import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { PLAYABLE_CARDS } from "@mc/content";
import { clickText, hasText, settle, waitFor } from "./helpers.js";
// @ts-expect-error: a plain .mjs script with no declarations
import { stagePackSource } from "../../../scripts/lib/stage-pack.mjs";
// @ts-expect-error: a plain .mjs script with no declarations
import { readStagedPacks, upsertPackIndex } from "../../../scripts/lib/pack-index.mjs";

/**
 * A local Mod Store for the e2e suite: community packs built from `content-packs/community/<id>` with the SDK, staged
 * the way the publish workflow stages them (`<id>/<version>/{zip,pack.json,preview.json,thumb.webp}`), and served from
 * the page's own origin through `page.route`, so no spec depends on R2 or the network.
 */
const COMMUNITY = fileURLToPath(new URL("../../../content-packs/community", import.meta.url));
const SDK = fileURLToPath(new URL("../../mod-sdk/", import.meta.url));
const JITI = join(SDK, "node_modules/jiti/lib/jiti-cli.mjs");
const MC_PACK = join(SDK, "src/bin.ts");
const SERVED = "/e2e-packs";

export const communityPackIds = (): string[] =>
  readdirSync(COMMUNITY).filter(
    // A pack still being scripted carries a DRAFT file (content-packs/community/<id>/DRAFT): skipped until it is removed.
    (name) => statSync(join(COMMUNITY, name)).isDirectory() && !existsSync(join(COMMUNITY, name, "DRAFT")),
  );

/**
 * The community packs that ship a hero's precon (`decks/`): the ones a spec can seat alone. A scenario pack (Mephisto)
 * has none; it is played from the scenario list, which `community-packs-start.test.ts` and the SDK smoke games cover.
 */
export const communityHeroPackIds = (): string[] =>
  communityPackIds().filter((name) => existsSync(join(COMMUNITY, name, "decks")));

export interface StagedCatalog {
  readonly dir: string;
  readonly index: unknown;
  /** The version each pack was staged at. */
  readonly versions: Readonly<Record<string, string>>;
  /** Each pack's name, as the Mod Store lists it. */
  readonly packName: Readonly<Record<string, string>>;
  /**
   * The hero each hero pack's precon is for, as the hero search and pickers name it (`precon.hero`). Not always the
   * pack's name: a house rule pack ships a precon for an official hero. Absent for a pack with no precon.
   */
  readonly heroName: Readonly<Record<string, string>>;
  dispose(): void;
}

/**
 * `packIds` and every pack they require (`requires.packs`, followed through), each after the packs it needs, as the
 * store installs them together (`view/mod-store-box-set.ts`). A required pack comes from `sourceDirs` or
 * `content-packs/community/<id>`.
 */
function withRequiredPacks(packIds: readonly string[], sourceDirs: Readonly<Record<string, string>>): string[] {
  const order: string[] = [];
  const visit = (id: string, chain: readonly string[]): void => {
    if (order.includes(id)) return;
    if (chain.includes(id)) throw new Error(`packs require each other in a loop: ${[...chain, id].join(" -> ")}`);
    const source = sourceDirs[id] ?? join(COMMUNITY, id);
    const manifest = JSON.parse(readFileSync(join(source, "pack.json"), "utf8")) as { requires?: { packs?: string[] } };
    for (const need of manifest.requires?.packs ?? []) visit(need, [...chain, id]);
    order.push(id);
  };
  for (const id of packIds) visit(id, []);
  return order;
}

/**
 * Builds the packs, and the packs they require, and the catalog that lists them, with every URL under
 * `<origin>/e2e-packs/`.
 */
export async function stageCatalog(
  origin: string,
  packIds: readonly string[],
  /** A pack's source folder when it is not `content-packs/community/<id>` (a spec's own changed copy). */
  sourceDirs: Readonly<Record<string, string>> = {},
): Promise<StagedCatalog> {
  const dir = mkdtempSync(join(tmpdir(), "mc-e2e-packs-"));
  const versions: Record<string, string> = {};
  const packName: Record<string, string> = {};
  const heroName: Record<string, string> = {};
  const sources: string[] = [];
  const outDirs: Record<string, string> = {};
  for (const id of withRequiredPacks(packIds, sourceDirs)) {
    const source = sourceDirs[id] ?? join(COMMUNITY, id);
    const manifest = JSON.parse(readFileSync(join(source, "pack.json"), "utf8")) as {
      version: string;
      name: string;
    };
    versions[id] = manifest.version;
    packName[id] = manifest.name;
    if (existsSync(join(source, "decks"))) heroName[id] = preconOf(source).hero;
    const staged = stagePackSource(source, id);
    sources.push(staged.root);
    const out = join(dir, id, manifest.version);
    // The packs it requires were built first (withRequiredPacks' order); the staged copy has no sibling folders, so
    // they are handed over with --with, as a creator would.
    const required = withRequiredPacks([id], sourceDirs)
      .filter((need) => need !== id)
      .flatMap((need) => ["--with", outDirs[need]!]);
    // The SDK is TypeScript ESM that Playwright's own loader cannot import, so the build runs as the `mc-pack` CLI does.
    // Community packs import the SDK by its published npm name (mod-sdk's scripts/build-npm.mjs), which the CLI
    // resolves to itself when MC_SDK_PACKAGE_NAME names it (mod-sdk's src/loader.ts).
    execFileSync(process.execPath, [JITI, MC_PACK, "build", staged.src, "--out", out, ...required], {
      stdio: "pipe",
      env: { ...process.env, MC_SDK_PACKAGE_NAME: "@champions-digital-game/mod-sdk" },
    });
    outDirs[id] = out;
  }
  const today = new Date().toISOString().slice(0, 10);
  const built = await readStagedPacks(dir, `${origin}${SERVED}`, today);
  const index = upsertPackIndex(undefined, built, { today, now: `${today}T00:00:00Z` });
  return {
    dir,
    index,
    versions,
    packName,
    heroName,
    dispose: () => {
      for (const path of [dir, ...sources]) rmSync(path, { recursive: true, force: true });
    },
  };
}

/** Serves the catalog (dev's `/packs/index.json` and the production URL) and every staged file. */
export async function serveCatalog(page: Page, staged: StagedCatalog): Promise<void> {
  const json = JSON.stringify(staged.index);
  await page.route(/\/packs\/index\.json(\?.*)?$/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: json,
    }),
  );
  await page.route(new RegExp(`${SERVED}/`), (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname.slice(SERVED.length + 1));
    try {
      const body = readFileSync(join(staged.dir, path));
      const type = path.endsWith(".json")
        ? "application/json"
        : path.endsWith(".zip")
          ? "application/zip"
          : "image/webp";
      return route.fulfill({ status: 200, contentType: type, headers: { "access-control-allow-origin": "*" }, body });
    } catch {
      return route.fulfill({ status: 404, body: "not found" });
    }
  });
}

interface Precon {
  readonly id: string;
  /** The name of the hero the deck is for: what the hero search finds it by. */
  readonly hero: string;
  /** The deck's cards that a setup instruction puts into play (see `setupCards` below). */
  readonly setupCards: readonly string[];
}

/**
 * Cards a precon puts into play at setup that carry no Setup keyword of their own: an identity's Setup ability puts
 * them there. Sentinel's alter ego: "Setup: Put each Component upgrade (Intact side up) into play."
 */
const SETUP_BY_IDENTITY: Readonly<Record<string, readonly string[]>> = {
  "sentinel-tw": ["x.sentinel-tw.02a", "x.sentinel-tw.03a", "x.sentinel-tw.04a", "x.sentinel-tw.05a"],
};

/** A pack's first suggested deck (its precon), read from `<source>/decks/`. */
function preconOf(source: string): Precon {
  const [file] = readdirSync(join(source, "decks")).filter((name) => name.endsWith(".json"));
  const deck = JSON.parse(readFileSync(join(source, "decks", file!), "utf8")) as {
    id: string;
    packCode: string;
    identityCardId: string;
    cards: { cardId: string }[];
  };
  const cardJson = (cardId: string): { name: string; keywords?: { name: string }[] } | null => {
    const path = join(source, "cards", `${cardId}.json`);
    return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
  };
  // A pack's own hero is in its cards; a house rule pack's precon can be for an official hero ("Don't Make Me
  // Angry!" ships a Hulk deck, identity `10001a`).
  const hero =
    cardJson(deck.identityCardId)?.name ?? PLAYABLE_CARDS.find((card) => card.id === deck.identityCardId)?.name;
  if (!hero) throw new Error(`${source}: the precon names identity ${deck.identityCardId}, which no card has`);
  const keyworded = deck.cards
    .map((entry) => entry.cardId)
    .filter((cardId) => cardJson(cardId)?.keywords?.some((keyword) => keyword.name === "setup"));
  return {
    id: deck.id,
    hero,
    setupCards: [...new Set([...keyworded, ...(SETUP_BY_IDENTITY[deck.packCode] ?? [])])],
  };
}

/** The id of a community pack's precon. */
export const communityPreconId = (packId: string): string => preconOf(join(COMMUNITY, packId)).id;

/** The name of the hero a community pack's precon is for, which is what the hero search finds it by. */
export const communityPreconHero = (packId: string): string => preconOf(join(COMMUNITY, packId)).hero;

/** The card ids a community pack's precon has in play once setup is done. */
export const communityPreconSetupCards = (packId: string): readonly string[] =>
  preconOf(join(COMMUNITY, packId)).setupCards;

/**
 * Answers the Mod Store's first-visit heads-up about mods with "Got it". It is an element over the store (`mc-mod-notice`),
 * so its text is the store scene's; a press on Install would never reach the store until it is answered. `optional`: the
 * notice may not have opened (a spec that visits the store twice).
 */
export async function answerModNotice(page: Page, opts: { optional?: boolean } = {}): Promise<void> {
  const open = opts.optional
    ? await hasText(page, "Got it", "ModStore")
    : await waitFor(
        async () => ((await hasText(page, "Got it", "ModStore")) ? true : null),
        "the mods notice opens",
        30_000,
      );
  if (!open) return;
  await clickText(page, "Got it", { sceneKey: "ModStore" });
  await waitFor(async () => (!(await hasText(page, "Got it", "ModStore")) ? true : null), "the notice closes");
  await settle(page);
}
