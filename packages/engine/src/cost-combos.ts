/**
 * Which of a legal action's choices pay together (`LegalAction.combos`, #1242 limit 2). `legalActions` lists a cost's
 * payable targets, controllers, either/or branches, X values and helpers one list at a time; that is exact when every
 * pairing of them pays, and over-offers when some do not: target A paying only on branch 0 and target B only on branch
 * 1 lists targets [A, B] and branches [0, 1], and the engine refuses A on branch 1 when it is sent. The variants
 * `legalActions` judges, and the trials an each-player discard is judged under, already know which pairings pay; this
 * module keeps them as combos, attached only when the flat lists over-offer, so a client narrows each later choice to
 * the ones compatible with its earlier picks. Every other action is listed exactly as before.
 */
import type { CostChoices, CostPartPayers, DelegableCostPart } from "./commands.js";
import type { InstanceId, PlayerId } from "./ids.js";
import type { LegalAction } from "./legal.js";

/**
 * One set of choices that pay together (`LegalAction.combos`): one value for each list the action has. A field is
 * absent when the action has no such list (no `controllers`, no `costBranches`, no `costHelp`, no X).
 */
export interface CostCombo {
  /** One of `targets`, or null when the action takes none. */
  readonly target: InstanceId | null;
  /** One of `controllers`. */
  readonly controllerId?: PlayerId;
  /** One of `costBranches`. */
  readonly branch?: number;
  /** Who pays each delegable part (`costHelp`), the user included. */
  readonly payers?: CostPartPayers;
  /**
   * The X values payable with these choices (`costX`, or `costXByBranch` for the combo's branch), smallest first. As
   * the flat lists, judged with each trial's own picks (`withChosenX`).
   */
  readonly x?: readonly number[];
}

/** The fields of a judged variant a combo reads (`legal.ts`'s `Variant`). */
export interface ComboSource {
  readonly target: InstanceId | null;
  readonly controllerId?: PlayerId;
  readonly branch?: number;
  readonly partPayers?: CostPartPayers;
  /**
   * Every cost pick the variant's command makes (`costChoices`), the ones no list shows included: the character a
   * "deal 1 damage to a friendly character" cost picks beside the target, say. Part of the variant's identity in the
   * search (`variantKey`), never of a combo: the board asks those picks as the cost is paid, and a combo stands for every
   * pick set sharing its listed choices.
   */
  readonly costChoices?: CostChoices;
}

const sortedPayers = (payers: CostPartPayers | undefined): readonly (readonly [string, PlayerId])[] =>
  Object.entries(payers ?? {})
    .flatMap(([part, payer]) => (payer === undefined ? [] : [[part, payer] as const]))
    .sort(([a], [b]) => a.localeCompare(b));

/** A combo's choices, X aside, as a string: equal for equal choices. */
const keyOf = (combo: CostCombo): string =>
  JSON.stringify([combo.target, combo.controllerId ?? null, combo.branch ?? null, sortedPayers(combo.payers)]);

/** A variant's choices as a combo, with the X values it pays when known. */
export const comboOf = (variant: ComboSource, x?: readonly number[]): CostCombo => ({
  target: variant.target,
  ...(variant.controllerId === undefined ? {} : { controllerId: variant.controllerId }),
  ...(variant.branch === undefined ? {} : { branch: variant.branch }),
  ...(variant.partPayers ? { payers: variant.partPayers } : {}),
  ...(x ? { x } : {}),
});

/** A variant's cost picks as sorted entries, each slot's cards in order: equal for equal picks. */
const sortedChoices = (choices: CostChoices | undefined): readonly (readonly [string, readonly InstanceId[]])[] =>
  Object.entries(choices ?? {}).sort(([a], [b]) => a.localeCompare(b));

/**
 * A variant's identity as a string, equal only for variants making the same choices: its listed ones (`comboOf`) and
 * every cost pick (`costChoices`). `firstLegalTrial` tracks each variant's outcome by it, so two variants sharing a
 * listed target but picking different cards for another slot (Codex review of PR #1285) are settled one by one: one
 * paying never settles the other, which another each-player discard trial may be the only one to pay.
 */
export const variantKey = (variant: ComboSource): string =>
  JSON.stringify([keyOf(comboOf(variant)), sortedChoices(variant.costChoices)]);

/** Every (choices, X) pair a combo stands for, as strings. */
const expandedKeys = (combo: CostCombo): readonly string[] => {
  const key = keyOf(combo);
  return combo.x ? combo.x.map((x) => `${key}|${x}`) : [`${key}|-`];
};

/**
 * The combos the working variants of one judgement pay (`evaluate`), or undefined when the flat lists they give
 * offer no pairing they do not: every value of each list paired with every value of the others is one of them. Cheap
 * on the hot path (it runs for every multi-target attack, thwart and play): with at most one list holding more than one
 * value nothing is over-offered, so it returns before building a combo; else one pass compares the number of distinct
 * combos with the product of each list's length.
 */
export function overOfferedCombos(working: readonly ComboSource[]): readonly CostCombo[] | undefined {
  if (working.length < 2) return undefined;
  const targets = new Set<InstanceId | null>();
  const controllers = new Set<PlayerId>();
  const branches = new Set<number>();
  // Each part's payers, as `evaluate` lists them in `costHelp`: a variant naming none for a part adds nothing.
  const payers = new Map<DelegableCostPart, Set<PlayerId>>();
  for (const variant of working) {
    targets.add(variant.target);
    if (variant.controllerId !== undefined) controllers.add(variant.controllerId);
    if (variant.branch !== undefined) branches.add(variant.branch);
    for (const [part, payer] of Object.entries(variant.partPayers ?? {})) {
      if (payer === undefined) continue;
      const seen = payers.get(part as DelegableCostPart) ?? new Set<PlayerId>();
      seen.add(payer);
      payers.set(part as DelegableCostPart, seen);
    }
  }
  const sizes = [targets.size, controllers.size, branches.size, ...[...payers.values()].map((seen) => seen.size)];
  if (sizes.filter((size) => size > 1).length < 2) return undefined;
  const combos = new Map<string, CostCombo>();
  for (const variant of working) {
    const combo = comboOf(variant);
    combos.set(keyOf(combo), combo);
  }
  const product = sizes.reduce((total, size) => total * Math.max(size, 1), 1);
  return product > combos.size ? [...combos.values()] : undefined;
}

/**
 * How many of `legal`'s flat lists offer more than one value, X counted as one list when any branch (or the cost)
 * lists more than one X.
 */
function varyingLists(legal: LegalAction): number {
  const lists = [
    legal.targets.length,
    legal.controllers?.length ?? 0,
    legal.costBranches?.length ?? 0,
    ...(legal.costHelp ?? []).map((help) => help.payers.length),
    Math.max(legal.costX?.length ?? 0, ...(legal.costXByBranch ?? []).map((xs) => xs?.length ?? 0)),
  ];
  return lists.filter((size) => size > 1).length;
}

/** The X values a combo on `branch` can pay, read as a client reads them (`costXByBranch`, else `costX`). */
function xOn(legal: LegalAction, branch: number | undefined): readonly number[] | undefined {
  if (legal.costXByBranch && branch !== undefined) return legal.costXByBranch[branch];
  return legal.costX;
}

/** Each value of `values`, or `[fallback]` when there are none. */
const orOne = <T>(values: readonly T[] | undefined, fallback: T): readonly T[] =>
  values && values.length > 0 ? values : [fallback];

/**
 * Every pairing `legal`'s flat lists offer, as combos: its own `combos` when it has them, else each target with each
 * controller, branch and set of payers, with the X listed for that branch.
 */
export function combosOf(legal: LegalAction): readonly CostCombo[] {
  if (legal.combos) return legal.combos;
  let payerSets: readonly (CostPartPayers | undefined)[] = [undefined];
  for (const help of legal.costHelp ?? []) {
    payerSets = help.payers.flatMap((payer) => payerSets.map((set) => ({ ...set, [help.part]: payer })));
  }
  return orOne<InstanceId | null>(legal.targets, null).flatMap((target) =>
    orOne<PlayerId | undefined>(legal.controllers, undefined).flatMap((controllerId) =>
      orOne<number | undefined>(legal.costBranches, undefined).flatMap((branch) =>
        payerSets.map((payers): CostCombo => {
          const x = xOn(legal, branch);
          return {
            target,
            ...(controllerId === undefined ? {} : { controllerId }),
            ...(branch === undefined ? {} : { branch }),
            ...(payers ? { payers } : {}),
            ...(x ? { x } : {}),
          };
        }),
      ),
    ),
  );
}

/** `combos` with those making the same choices made one, their X values together, smallest first. */
export function unitedCombos(combos: readonly CostCombo[]): readonly CostCombo[] {
  const byKey = new Map<string, CostCombo>();
  for (const combo of combos) {
    const key = keyOf(combo);
    const seen = byKey.get(key);
    if (!seen) {
      byKey.set(key, combo);
      continue;
    }
    const x = seen.x || combo.x ? [...new Set([...(seen.x ?? []), ...(combo.x ?? [])])].sort((p, q) => p - q) : null;
    byKey.set(key, x ? { ...seen, x } : seen);
  }
  return [...byKey.values()];
}

/**
 * `combos` when `legal`'s flat lists (its own `combos` aside) offer a pairing, X included, that none of them pays;
 * undefined when they offer none, so the verdict needs no `combos`. With at most one list offering a choice the lists
 * offer nothing more than `combos` pay, and nothing is compared.
 */
export function combosIfOverOffered(
  combos: readonly CostCombo[],
  legal: LegalAction,
): readonly CostCombo[] | undefined {
  if (varyingLists(legal) < 2) return undefined;
  const paid = new Set(combos.flatMap(expandedKeys));
  const { combos: _own, ...flat } = legal;
  return combosOf(flat).some((combo) => expandedKeys(combo).some((key) => !paid.has(key))) ? combos : undefined;
}

/**
 * The combos of two trials' verdicts for one action, merged into `merged` (`mergeTrialVerdicts`): each trial's
 * pairings (`combosOf`), one combo per set of choices with the X values of both. Undefined when `merged`'s flat lists
 * offer no pairing outside them, so the merged verdict carries no `combos`.
 */
export function mergedCombos(a: LegalAction, b: LegalAction, merged: LegalAction): readonly CostCombo[] | undefined {
  if (varyingLists(merged) < 2) return undefined;
  return combosIfOverOffered(unitedCombos([...combosOf(a), ...combosOf(b)]), merged);
}
