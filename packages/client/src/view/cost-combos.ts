/**
 * Narrowing a legal action's later choices to the ones that pay with its earlier picks (`LegalAction.combos`, #1242).
 * `legalActions` lists targets, controllers, either/or branches, helpers and X values one list at a time; when some
 * pairing of them does not pay (target A only on branch 0, target B only on branch 1) it also lists the pairings that
 * do, and the board asks each later question from the entry narrowed by the answers so far: helpers, then the
 * controller, then the target, then the branch, then X. An action with no `combos` is returned as it is.
 */
import type { CostCombo, CostPartPayers, DelegableCostPart, InstanceId, LegalAction, PlayerId } from "@mc/engine";

/** What the player has picked so far. Absent (or null) for a question not asked yet. */
export interface ComboPicks {
  readonly target?: InstanceId | null;
  readonly controllerId?: PlayerId | null;
  readonly branch?: number;
  readonly x?: number;
  /** The parts whose payer the player chose (`costHelp`). */
  readonly payers?: CostPartPayers;
}

/** `combo` agrees with every pick made. A combo with no value for a list the pick names is not narrowed by it. */
function matches(combo: CostCombo, picks: ComboPicks): boolean {
  if (picks.target != null && combo.target !== picks.target) return false;
  if (picks.controllerId != null && combo.controllerId !== undefined && combo.controllerId !== picks.controllerId) {
    return false;
  }
  if (picks.branch !== undefined && combo.branch !== undefined && combo.branch !== picks.branch) return false;
  if (picks.x !== undefined && combo.x && !combo.x.includes(picks.x)) return false;
  for (const [part, payer] of Object.entries(picks.payers ?? {})) {
    const paidBy = combo.payers?.[part as keyof CostPartPayers];
    if (paidBy !== undefined && payer !== undefined && paidBy !== payer) return false;
  }
  return true;
}

const sortedUnion = (lists: readonly (readonly number[])[]): readonly number[] =>
  [...new Set(lists.flat())].sort((a, b) => a - b);

/**
 * `entry` with its lists cut to the values some combo matching `picks` names, and `combos` to those combos: the
 * targets, controllers, branches, helpers and X values still payable with what has been picked. `example` is left as
 * the engine built it (the board builds the command from the picks, `soleNarrowedTarget`). `entry` itself when it has
 * no `combos`, or when no combo matches the picks: a pick the engine did not list never empties every list (the
 * engine judges the command it is sent).
 */
export function narrowedByCombos<T extends LegalAction>(entry: T, picks: ComboPicks): T {
  if (!entry.combos) return entry;
  const combos = entry.combos.filter((combo) => matches(combo, picks));
  if (combos.length === 0) return entry;
  const targets = new Set(combos.map((combo) => combo.target));
  const controllers = new Set(combos.map((combo) => combo.controllerId));
  const branches = new Set(combos.map((combo) => combo.branch));
  // X and helpers narrow only when the combos name them; else the lists stand as the engine gave them.
  const withX = combos.some((combo) => combo.x);
  const xOf = (branch: number | undefined): readonly number[] =>
    sortedUnion(combos.flatMap((combo) => (combo.x && combo.branch === branch ? [combo.x] : [])));
  const anyX = sortedUnion(combos.flatMap((combo) => (combo.x ? [combo.x] : [])));
  const withPayers = combos.some((combo) => combo.payers);
  return {
    ...entry,
    combos,
    targets: entry.targets.filter((target) => targets.has(target)),
    ...(entry.controllers ? { controllers: entry.controllers.filter((id) => controllers.has(id)) } : {}),
    ...(entry.costBranches ? { costBranches: entry.costBranches.filter((branch) => branches.has(branch)) } : {}),
    ...(withX && entry.costXByBranch
      ? {
          costXByBranch: entry.costXByBranch.map((xs, branch) => (xs ? xs.filter((x) => xOf(branch).includes(x)) : xs)),
        }
      : withX && entry.costX
        ? { costX: entry.costX.filter((x) => anyX.includes(x)) }
        : {}),
    ...(withPayers && entry.costHelp
      ? {
          costHelp: entry.costHelp.map((help) => ({
            ...help,
            payers: help.payers.filter((payer) => combos.some((combo) => combo.payers?.[help.part] === payer)),
          })),
        }
      : {}),
  };
}

/**
 * The one target a narrowed entry leaves, when the combos narrowed it to one: the board then aims at it as if the
 * player had picked it, since `example` may name another (the engine's first, which the picks ruled out). Null when the
 * entry has no `combos` or more than one target (or none) is left.
 */
export function soleNarrowedTarget(entry: LegalAction): InstanceId | null {
  return entry.combos && entry.targets.length === 1 ? entry.targets[0]! : null;
}

/**
 * The next "who pays?" question narrowed to the payers that pay with the answers given so far (`LegalAction.combos`):
 * with two helped parts, the second offers only the players some combo pairs with the first answer. The prompt itself
 * when the entry has no combos, or when none would be left.
 */
export function narrowedHelpPrompt<
  P extends { readonly part: DelegableCostPart; readonly options: readonly O[] },
  O extends { readonly playerId: PlayerId },
>(entry: LegalAction, prompt: P, answers: readonly (readonly [DelegableCostPart, PlayerId])[]): P {
  if (!entry.combos) return prompt;
  const narrowed = narrowedByCombos(entry, { payers: Object.fromEntries(answers) });
  const payers = narrowed.costHelp?.find((help) => help.part === prompt.part)?.payers;
  if (!payers) return prompt;
  const options = prompt.options.filter((option) => payers.includes(option.playerId));
  return options.length > 0 ? { ...prompt, options } : prompt;
}
