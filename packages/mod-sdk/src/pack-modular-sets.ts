/**
 * The modular encounter sets a pack itself brings (issue #1443): its own sets that are no hero's nemesis set, not bound
 * to a scenario, and not named by any of the pack's scenarios as its Standard or Expert set (a scenario's own set
 * stays in: the pack's own scenario keeps its sets whatever is hidden, `hiddenModularSetsAt`). This is the list a
 * `hideModularSets` setting effect (`PackSettingEffect`) may name, and what it hides when it names none. Data only, so
 * the validator and the client agree on it.
 */
import type { EncounterSet, PackSetting } from "@mc/content";

const idsOf = (value: unknown): readonly string[] =>
  Array.isArray(value) ? (value as unknown[]).filter((id): id is string => typeof id === "string") : [];

export function packModularSetIds(pack: {
  readonly encounterSets?: readonly EncounterSet[];
  readonly scenarios?: readonly unknown[];
}): readonly string[] {
  const used = new Set<string>();
  for (const scenario of pack.scenarios ?? []) {
    if (typeof scenario !== "object" || scenario === null) continue;
    const record = scenario as Record<string, unknown>;
    for (const key of ["standardEncounterSetIds", "expertEncounterSetIds"])
      for (const id of idsOf(record[key])) used.add(id);
  }
  return (pack.encounterSets ?? [])
    .filter((set) => set.nemesisOfIdentityId === undefined && set.scenarioBound !== true && !used.has(set.id as string))
    .map((set) => set.id as string);
}

/** The set ids a toggle's `hideModularSets` effect hides while it is on; empty for any other setting. */
export function hideModularSetIdsOf(
  setting: PackSetting,
  pack: Parameters<typeof packModularSetIds>[0],
): readonly string[] {
  if (setting.kind !== "toggle" || setting.effect?.kind !== "hideModularSets") return [];
  const own = packModularSetIds(pack);
  return setting.effect.sets ? setting.effect.sets.filter((id) => own.includes(id)) : own;
}
