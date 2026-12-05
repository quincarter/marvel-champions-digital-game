/**
 * What the packs a pack lists in `requires.packs` offer it, as `validatePack` takes it (issue #1222). Browser-safe.
 * Used by the `mc-pack` CLI (`./required-load.ts` finds the packs on disk); it mirrors how the client's pack loader
 * (`packages/client/src/packs/pack-load.ts`) builds the same options, which that loader could adopt.
 */
import type { AnyCard, EncounterSet, Scenario } from "@mc/content";
import { packEncounterSetRecords, packScenarioRecords, type PackGameContent } from "./game.js";
import type { ValidateOptions } from "./validate.js";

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
