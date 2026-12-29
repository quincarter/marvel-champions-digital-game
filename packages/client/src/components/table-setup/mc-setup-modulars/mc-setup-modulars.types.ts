import type { CivilWarTableSummary } from "../../../view/civil-war-table-summary.js";
import type { HoodModularSetOption } from "../../../view/hood-modular-sets.js";
import type { ModularSetOption, RequiredEncounterSet } from "../../../view/modular-sets.js";
import type { SetPicture } from "../../set-tile/mc-set-tile/mc-set-tile.types.js";

/** The saved combinations' Save and Load chips (#1383). */
export interface ModularCombosInput {
  /** Something is chosen to save. */
  readonly canSave: boolean;
  /** How many combinations are saved (Load is off at none). */
  readonly saved: number;
}

/** What the Modular sets section shows. A Civil War build shows `cw` in place of the picker. */
export interface ModularsInput {
  readonly cw: CivilWarTableSummary | null;
  /** The villain the required sets are "required by". */
  readonly villainName: string;
  readonly required: readonly RequiredEncounterSet[];
  /** Several villains each bring a required set, so the villains' CARDS chip belongs to no one of them. */
  readonly eachVillainHasASet?: boolean;
  readonly options: readonly ModularSetOption[];
  /** The Hood's own set-aside candidates (empty for every other scenario). */
  readonly hood: readonly HoodModularSetOption[];
  /** Whether the header offers a Random draw. */
  readonly randomSets: boolean;
  /** Whether the header also offers "Random (thematic)" (#1559): only beside Random, with its setting on. */
  readonly thematicRandom?: boolean;
  /** The header's right label ("2 of 2 chosen", a Civil War build's "Ready-made"). */
  readonly right: string;
  /** Which phone groups the player has shown or hidden (an absent group follows its own default). */
  readonly openGroups: ReadonlyMap<string, boolean>;
  /** Save / Load under the header; null where the picker is not shown (a Civil War build, a scenario with no modular set). */
  readonly combos: ModularCombosInput | null;
  /** What the last save or load did ("Loaded “Hydra night”. …"), or null. */
  readonly notice: string | null;
  /** Each set's picture (its most recognizable card), by set id; a set with no cards on hand has none. */
  readonly pictures: ReadonlyMap<string, SetPicture>;
}
