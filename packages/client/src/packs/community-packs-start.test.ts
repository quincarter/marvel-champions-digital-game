import "fake-indexeddb/auto";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { IDBFactory } from "fake-indexeddb";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { PackManifest } from "@mc/content";
import { readPackInput, requiredPackContentOf, requiredPackValidateOptions, type PackInput } from "@mc/mod-sdk";
import { buildPack } from "@mc/mod-sdk/build";
// @ts-expect-error: a plain .mjs script with no declarations
import { stagePackSource } from "../../../../scripts/lib/stage-pack.mjs";
import { buildScenarioWithLoadedPacks } from "../content/pool.js";
import { gameDeps, setGamePacks } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { boardModel } from "../view/board-model.js";
import { loadActivePacks } from "./active-packs.js";
import { loadedPacks, setLoadedPacks } from "./pack-registry.js";
import { IdbPackStore } from "./pack-store.js";

const COMMUNITY = fileURLToPath(new URL("../../../../content-packs/community", import.meta.url));
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

const outDirs: string[] = [];
afterAll(() => {
  for (const dir of outDirs) rmSync(dir, { recursive: true, force: true });
});
beforeEach(() => {
  setLoadedPacks([]);
  setGamePacks(undefined);
});

interface BuiltPack {
  readonly manifest: PackManifest;
  readonly files: Map<string, Uint8Array>;
  /** The packs to install before it: everything its `requires.packs` needs, each after the packs it needs. */
  readonly needs: readonly BuiltPack[];
}

const builds = new Map<string, Promise<BuiltPack>>();

/**
 * The community pack `packId`, built the way the store publishes it, once per file. A pack that lists other packs in
 * `requires.packs` (issue #1222) is built against them, as `mc-pack build` builds it against its sibling folders.
 */
function builtPack(packId: string, chain: readonly string[] = []): Promise<BuiltPack> {
  if (chain.includes(packId)) throw new Error(`packs require each other in a loop: ${[...chain, packId].join(" -> ")}`);
  let pending = builds.get(packId);
  if (!pending) {
    pending = build(packId, [...chain, packId]);
    builds.set(packId, pending);
  }
  return pending;
}

async function build(packId: string, chain: readonly string[]): Promise<BuiltPack> {
  const source = JSON.parse(readFileSync(join(COMMUNITY, packId, "pack.json"), "utf8")) as {
    requires?: { packs?: readonly string[] };
  };
  const direct = await Promise.all((source.requires?.packs ?? []).map((id) => builtPack(id, chain)));
  const needs = [...new Set(direct.flatMap((pack) => [...pack.needs, pack]))];
  const inputs: PackInput[] = direct.map((pack) => readPackInput(pack.manifest, pack.files));
  const outDir = mkdtempSync(join(tmpdir(), "mc-community-"));
  outDirs.push(outDir);
  // CI has no pack pictures: build from a copy without the alternate-art list when the images are missing.
  const staged = stagePackSource(join(COMMUNITY, packId), packId);
  outDirs.push(staged.root);
  await buildPack(staged.src, outDir, requiredPackValidateOptions(requiredPackContentOf(inputs)));
  const manifest = JSON.parse(readFileSync(join(outDir, "pack.json"), "utf8")) as PackManifest;
  const files = new Map<string, Uint8Array>();
  for (const full of walk(outDir)) {
    const path = relative(outDir, full).split(sep).join("/");
    if (!["pack.json", "preview.json", "thumb.webp"].includes(path) && !path.endsWith(".zip"))
      files.set(path, new Uint8Array(readFileSync(full)));
  }
  return { manifest, files, needs };
}

/** Every community pack, built the way the store publishes it, installed and started through the client's own path. */
// A pack still being scripted carries a DRAFT file: skipped until it is removed.
const ready = (name: string): boolean =>
  statSync(join(COMMUNITY, name)).isDirectory() && !existsSync(join(COMMUNITY, name, "DRAFT"));
for (const packId of readdirSync(COMMUNITY).filter(ready)) {
  describe(`community pack ${packId}`, () => {
    it("starts a one-seat game with its precon and builds the board model for the seat", async () => {
      const built = await builtPack(packId);
      const store = new IdbPackStore({ factory: new IDBFactory() });
      for (const pack of [...built.needs, built]) await store.install(pack.manifest, pack.files);
      const statuses = await loadActivePacks(store);
      for (const pack of [...built.needs, built])
        expect(statuses.find((status) => status.id === pack.manifest.id)).toMatchObject({ loaded: true });
      // A hero pack starts its precon alone at the Core Rhino; a scenario pack (no precon) starts each of its own
      // scenarios with a base precon; a house rule (docs/custom-content-packs.md §11.11) starts the Core Rhino with a
      // base precon, its rule on when it is a per-game toggle; a player-cards pack (cards for the deck builder, no
      // precon or scenario) starts the Core Rhino with a base precon, its cards installed; a campaign pack whose
      // scenarios are its required packs' starts each campaign's first scenario with a base precon.
      const pack = loadedPacks().find((loaded) => loaded.id === packId)!;
      const houseRules = (pack.houseRule?.traitAdditions?.length ?? 0) > 0 ? [pack.id] : [];
      const baseStart = [{ scenarioId: "rhino", deckId: "core-spider-man-justice" }];
      const starts = pack.houseRule
        ? baseStart
        : pack.decks.length > 0
          ? pack.decks.map((deck) => ({ scenarioId: "rhino", deckId: deck.id as string }))
          : (pack.scenarios ?? []).length > 0
            ? (pack.scenarios ?? []).map((scenario) => ({
                scenarioId: scenario.id as string,
                deckId: "core-spider-man-justice",
              }))
            : built.manifest.kind === "player-cards"
              ? baseStart
              : (pack.campaigns ?? []).flatMap((campaign) =>
                  campaign.record.scenarioIds.slice(0, 1).map((scenarioId) => ({
                    scenarioId: scenarioId as string,
                    deckId: "core-spider-man-justice",
                  })),
                );
      expect(starts.length).toBeGreaterThan(0);
      for (const { scenarioId, deckId } of starts) {
        // The setup screen's preview builds the scenario on the main thread first: it threw "no playable starter deck"
        // for a pack's precon and left a blank screen behind "Play 1 hero".
        const preview = buildScenarioWithLoadedPacks(scenarioId, {
          difficulty: "standard",
          players: [{ starterDeckId: deckId }],
          seed: 11,
        });
        expect(preview.players).toHaveLength(1);
        const session = new SessionStore(new LocalEngineHost());
        await session.start({
          scenarioId,
          difficulty: "standard",
          players: [{ starterDeckId: deckId }],
          seed: 11,
          ...(houseRules.length > 0 ? { houseRules } : {}),
        });
        expect(session.state.config?.houseRules ?? []).toEqual(houseRules);
        for (let step = 0; step < 40; step++) {
          const legal = session.state.legal;
          if (!legal || legal.actions.kind !== "choice") break;
          const { choice } = legal.actions;
          await session.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
        }
        const game = session.state.game!;
        const seat = game.players[0]!.playerId;
        const model = boardModel(game, seat, gameDeps(), session.state.legal?.actions ?? null);
        expect(model.hand.length).toBeGreaterThan(0);
      }
    }, 60_000);
  });
}
