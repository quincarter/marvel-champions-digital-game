/**
 * The modular sets a pack's own setting hides in scenario setup (issue #1443): a toggle that is ON and carries a
 * `hideModularSets` effect (`PackSettingEffect`, docs/custom-content-packs.md §5). Pure: the packs and the player's
 * setting values come in as arguments, so the rules are tested without a store. Setup reads it once, when the picker is
 * drawn or a random draw is made; a game already set up, a resumed one and a replay never ask, because the picks are
 * recorded in the game's config.
 */
import { hideModularSetIdsOf } from "@mc/mod-sdk/game";
import type { Scenario } from "@mc/content";
import { loadedPacks } from "./pack-registry.js";
import type { PackRuntime } from "./pack-runtime.js";
import { packSettingValues, type PackSettingValues } from "./pack-settings-store.js";

type HidingPack = Pick<PackRuntime, "id" | "settings" | "encounterSets" | "scenarios">;

/** Hidden set id to the id of the pack that hides it. `values` is each pack's setting values by pack id. */
export type HiddenModularSets = ReadonlyMap<string, string>;

/** Every modular set hidden by a toggle that is on, with the pack that hides it. A missing value reads as the default. */
export function hiddenModularSets(
  packs: readonly HidingPack[],
  values: Readonly<Record<string, PackSettingValues>>,
): HiddenModularSets {
  const out = new Map<string, string>();
  for (const pack of packs) {
    for (const setting of pack.settings ?? []) {
      if (setting.kind !== "toggle" || setting.effect?.kind !== "hideModularSets") continue;
      const on = values[pack.id]?.[setting.id] ?? setting.default;
      if (on !== true) continue;
      for (const id of hideModularSetIdsOf(setting, pack)) if (!out.has(id)) out.set(id, pack.id);
    }
  }
  return out;
}

/**
 * What stays hidden at `scenario`: a scenario of a pack, or one that plays one of its sets as its own, keeps all of that
 * pack's sets, so a scenario pack is always playable. Only the optional modular choices are ever hidden.
 */
export function hiddenModularSetsAt(
  hidden: HiddenModularSets | undefined,
  scenario: Pick<Scenario, "id" | "encounterSetIds">,
  packs: readonly HidingPack[],
): ReadonlySet<string> {
  if (!hidden || hidden.size === 0) return new Set();
  const exempt = new Set<string>();
  for (const pack of packs) {
    const ownSets = new Set((pack.encounterSets ?? []).map((set) => set.id as string));
    if (
      (pack.scenarios ?? []).some((own) => own.id === scenario.id) ||
      scenario.encounterSetIds.some((id) => ownSets.has(id as string))
    )
      exempt.add(pack.id);
  }
  return new Set([...hidden].filter(([, packId]) => !exempt.has(packId)).map(([setId]) => setId));
}

/** The hidden sets as the player has the settings now: main thread only (reads the loaded packs and local storage). */
export function currentHiddenModularSets(): HiddenModularSets {
  const packs = loadedPacks();
  return hiddenModularSets(
    packs,
    Object.fromEntries(packs.map((pack) => [pack.id, packSettingValues(pack.id, pack)] as const)),
  );
}
