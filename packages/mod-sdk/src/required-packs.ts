/**
 * What the packs a pack lists in `requires.packs` offer it, as `validatePack` takes it (issue #1222). Browser-safe.
 * Used by the `mc-pack` CLI (`./required-load.ts` finds the packs on disk); it mirrors how the client's pack loader
 * (`packages/client/src/packs/pack-load.ts`) builds the same options, which that loader could adopt, and checks the
 * id conflicts the client's `active-packs.ts` refuses at load time.
 */
import * as content from "@mc/content";
import type { AnyCard, EncounterSet, Scenario } from "@mc/content";
import { packEncounterSetRecords, packScenarioRecords, type PackGameContent } from "./game.js";
import type { PackIssue, ValidateOptions } from "./validate.js";

/** The cards, encounter sets and scenarios of the packs a pack requires. */
export interface RequiredPackContent {
  readonly cards: readonly AnyCard[];
  readonly encounterSets: readonly EncounterSet[];
  readonly scenarios: readonly Scenario[];
}

/** The content of `packs` (the packs a pack's `requires.packs` lists, already loaded). */
export function requiredPackContentOf(packs: readonly PackGameContent[]): RequiredPackContent {
  return {
    cards: packs.flatMap((pack) => pack.cards as readonly AnyCard[]),
    encounterSets: packEncounterSetRecords(packs),
    scenarios: packScenarioRecords(packs),
  };
}

/** The `validatePack` options for a pack whose required packs offer `content`: their card codes and their content. */
export function requiredPackValidateOptions(
  content: RequiredPackContent,
): Required<Pick<ValidateOptions, "requiredPackCards" | "requiredPackContent">> {
  return {
    requiredPackCards: new Set(content.cards.map((card) => card.id as string)),
    requiredPackContent: content,
  };
}

/** The parts of a pack whose ids the game's loader keeps unique across installed packs. */
export interface PackOwnedIds {
  readonly manifest: { readonly id: string };
  readonly decks?: readonly unknown[];
  readonly scenarios?: readonly unknown[];
  readonly encounterSets?: readonly unknown[];
}

let defaultBaseDeckIds: ReadonlySet<string> | undefined;

/**
 * Every base game starter deck id: each `*_STARTER_DECKS` list the content package exports. It must match the client's
 * `POOL_STARTER_DECKS` (`packages/client/src/content/pool.ts`), the list `active-packs.ts` drops shadowing pack decks
 * by; that list lives in the client, which the SDK may not import, and it is built from these same content exports.
 */
export function baseStarterDeckIds(): ReadonlySet<string> {
  defaultBaseDeckIds ??= new Set(
    Object.entries(content).flatMap(([name, value]) =>
      name.endsWith("_STARTER_DECKS") && Array.isArray(value)
        ? (value as readonly { readonly id: unknown }[]).map((deck) => String(deck.id))
        : [],
    ),
  );
  return defaultBaseDeckIds;
}

const idsOf = (records: readonly unknown[] | undefined): string[] =>
  (records ?? []).flatMap((record) =>
    typeof record === "object" && record !== null && typeof (record as { id?: unknown }).id === "string"
      ? [(record as { id: string }).id]
      : [],
  );

/**
 * The deck, scenario and encounter set ids `pack` shares with the packs it requires (`required`, each after the packs
 * it needs), or that two of those share. Each pack passes its own id-prefix check, yet the game's loader
 * (`packages/client/src/packs/active-packs.ts`) gives an id to the first pack loaded with it and skips any later pack
 * that reuses it, so such a pack never loads. A deck whose id is a base game deck's is no conflict: the loader drops
 * it from every pack (base wins) before it claims any id.
 */
export function requiredPackConflicts(
  pack: PackOwnedIds,
  required: readonly PackOwnedIds[],
  baseDeckIds: ReadonlySet<string> = baseStarterDeckIds(),
): PackIssue[] {
  const issues: PackIssue[] = [];
  const kinds = [
    { key: "decks", label: "deck", file: "decks", skip: (id: string) => baseDeckIds.has(id) },
    { key: "scenarios", label: "scenario", file: "scenarios", skip: () => false },
    { key: "encounterSets", label: "encounter set", file: "encounter-sets", skip: () => false },
  ] as const;
  for (const kind of kinds) {
    const owner = new Map<string, string>();
    for (const other of required) {
      for (const id of new Set(idsOf(other[kind.key]))) {
        if (kind.skip(id)) continue;
        const first = owner.get(id);
        if (first !== undefined && first !== other.manifest.id)
          issues.push({
            path: "pack.json requires.packs",
            message: `required packs "${first}" and "${other.manifest.id}" both have ${kind.label} "${id}": the game loads only the first of them`,
          });
        else owner.set(id, other.manifest.id);
      }
    }
    for (const id of new Set(idsOf(pack[kind.key]))) {
      const first = owner.get(id);
      if (first !== undefined && !kind.skip(id))
        issues.push({
          path: `${kind.file}/${id}`,
          message: `${kind.label} id "${id}" is also ${kind.label === "encounter set" ? "an" : "a"} ${kind.label} of required pack "${first}": the game would refuse this pack`,
        });
    }
  }
  return issues;
}
