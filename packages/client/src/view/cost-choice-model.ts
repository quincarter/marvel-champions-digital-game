/**
 * Choosing an either/or cost branch, or how many counters an "up to N" cost removes — made up front, like every
 * other cost pick (RRG 1.8 "Initiating Abilities", p. 24, step 5; docs/phase7-wave3.md §3.32, §3.36). `legalActions`
 * offers the payable branches (`LegalAction.costBranches`) and the counter range (`LegalAction.costCounters`), but
 * `example` only ever answers with the engine's own default (the first payable branch; the most counters) — the
 * same gap `discard-choice-model.ts` fills for a "discard N cards" cost, mirrored here for these two.
 *
 * The branch labels are drawn straight from the ability's own printed `AbilityCost` shape (a small, generic
 * describer covering the handful of cost kinds cycle 2 actually combines in an `either`), not restated as prose
 * anywhere else — so a new `either` cost the pool adds later still gets a legible label with no client change,
 * as long as its branches use vocabulary this file already knows.
 */
import {
  activeAbilityRefs,
  anyCounterCostChoice,
  costAsDetermined,
  inPlayPicksOf,
  playCostWith,
  resolveValue,
  type AbilityCost,
  type Command,
  type CostSelection,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type LegalAction,
  type PlayerId,
} from "@mc/engine";
import type { AbilityId } from "@mc/content";
import { t } from "../i18n/translate.js";
import { eachPlayerPhrase } from "./ability-label.js";

export type CostChoicePrompt =
  | { readonly kind: "branch"; readonly options: readonly { readonly branch: number; readonly label: string }[] }
  | {
      readonly kind: "counters";
      readonly min: number;
      readonly max: number;
      readonly label: string;
      /** `"x"`: the number is a cost's X (`LegalAction.costX`, #1172), sent as `costSelection.x`, not a counter count. */
      readonly selects?: "x";
      /** The numbers offered when they are not every one from `min` to `max` (a cost's payable X values). */
      readonly values?: readonly number[];
    }
  /**
   * "Remove a counter from a [[Tech]] upgrade →" on a card holding more than one type (`counterTypesPromptFor`; review
   * of #1172): each way of making up the count from the types it holds, sent as `costSelection.counterTypes`.
   */
  | {
      readonly kind: "counterTypes";
      readonly options: readonly {
        readonly counterTypes: Readonly<Record<string, number>>;
        readonly label: string;
      }[];
    };

/** The numbers a counter-count prompt offers: its `values`, else every one from `min` to `max`. */
export function costCountValues(prompt: Extract<CostChoicePrompt, { kind: "counters" }>): readonly number[] {
  return prompt.values ?? Array.from({ length: prompt.max - prompt.min + 1 }, (_, i) => prompt.min + i);
}

/** Up to this many numbers are one button each (one or two rows on a phone); more become a stepper. */
export const COUNT_BUTTON_LIMIT = 12;

/**
 * How a counter-count prompt is drawn: a button per number, or, when a "Choose X" cost lists hundreds of payable values,
 * a − / + stepper over the sorted values (one bar row however many there are).
 */
export function costCountsMode(prompt: Extract<CostChoicePrompt, { kind: "counters" }>): "buttons" | "stepper" {
  return costCountValues(prompt).length > COUNT_BUTTON_LIMIT ? "stepper" : "buttons";
}

/** The stepper's position in the sorted values: where it starts (the smallest), and one step either way, clamped. */
export const stepperStart = (): number => 0;
export function stepperMove(index: number, delta: number, count: number): number {
  return Math.max(0, Math.min(count - 1, index + delta));
}

/**
 * The question the cost-choice bar asks. A counter count says what the number is for ("Remove how many chi counters?"):
 * "How many chi?" alone read as a caption, and the numbers beside it went unpressed (issue #856).
 */
export function costChoiceTitle(prompt: CostChoicePrompt): string {
  // The arrow points at the choices: the bar's red title read as the button to press (#1339).
  if (prompt.kind === "branch") return t("costChoice.branch.title");
  if (prompt.kind === "counterTypes") return t("costChoice.counterTypes.title");
  if (prompt.selects === "x") return "Choose X";
  const noun = prompt.label === "counters" ? "counters" : `${prompt.label} counters`;
  return `Remove how many ${noun}?`;
}

/**
 * The `AbilityCost` an action's `useAbility`/action-triggered `playCard` would pay, mirroring
 * `discard-choice-model.ts`'s own lookup — resolved with `costAsDetermined` so a `conditional` cost (Navigation
 * Column, 16172) shows the branch the board actually has, not the printed template.
 */
export function actionAbilityCost(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  action: LegalAction["action"],
  /** The event's Action ability being played, when the player chose one of several (`playCard.abilityId`). */
  abilityId?: AbilityId,
): AbilityCost | undefined {
  if (action.kind === "useAbility") {
    return costAsDetermined(state, deps, action.instanceId, playerId, deps.abilities[action.abilityId]?.cost);
  }
  if (action.kind !== "playCard") return undefined;
  // The whole cost of the play, as the engine prices and pays it (`playCostWith`): the event's Action cost with the
  // card's additional cost to play ("As an additional cost to play this event, exhaust Arms (Intact) or destroy it").
  return playCostWith(
    state,
    deps,
    action.instanceId,
    playerId,
    eventActionCost(state, deps, playerId, action.instanceId, abilityId),
  );
}

/** The cost of the Action ability a card in hand resolves when played, as determined; none when it has no Action. */
function eventActionCost(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  instanceId: InstanceId,
  abilityId?: AbilityId,
): AbilityCost | undefined {
  for (const ref of activeAbilityRefs(state, instanceId)) {
    if (abilityId !== undefined && ref.id !== abilityId) continue;
    const definition = deps.abilities[ref.id];
    if (definition?.trigger.kind === "action") {
      return costAsDetermined(state, deps, instanceId, playerId, definition.cost);
    }
  }
  return undefined;
}

const IN_PLAY_VERB = {
  exhaust: "exhaust",
  ready: "ready",
  return: "return",
  discard: "discard",
  damage: "deal 1 damage to",
  flip: "flip",
  status: "discard a status card from",
  choose: "choose",
} as const;

/**
 * "exhaust Arms (Intact)", "discard 2 Gadget cards": a cost paid with cards in play (`exhaustCards`, `flipCards`, …),
 * named by the title its query asks for when it names one, else by how many cards it takes.
 */
function inPlayPickPhrase(cost: AbilityCost): readonly string[] {
  return inPlayPicksOf(cost).map(({ mode, pick }) => {
    // A pick sized by a value ("X enemies", `InPlayCostPick.count`) is said as X.
    const count = pick.count
      ? "X"
      : pick.max === undefined
        ? pick.min <= 1
          ? "any number of"
          : `${pick.min} or more`
        : pick.min === pick.max
          ? `${pick.min}`
          : `${pick.min}-${pick.max}`;
    const named = typeof pick.query.name === "string" ? pick.query.name : null;
    const what = named ?? (count === "1" ? "a card" : `${count} cards`);
    const subject = named && count !== "1" ? `${count} ${named}` : what;
    return `${IN_PLAY_VERB[mode]} ${subject}`;
  });
}

/**
 * "The top N cards of your deck", for `AbilityCost.discardFromDeck` — a plain number, or a `ValueSpec` (Shield
 * Spell, `mts` 21061: `eventAmount`, sized from a damage event this description is shown before any attack starts;
 * Aunt May & Uncle Ben, `spdr` 31007: `ifElse(isAlterEgo(), 3, 2)`).
 *
 * Resolved to the real number this cost would pay right now whenever there's a game to resolve it against
 * (`resolveContext`) — the same number `describeCost`'s caller already has state for. Without one (this function's
 * own unit tests, which call it directly), or for a value nothing here can resolve without an event in progress
 * (`eventAmount`), this falls back to a phrase that reads the value's own printed shape instead of the number:
 * `ifElse(isAlterEgo(), …)`'s "the top 2 (3 in alter-ego) cards", the same two counts Aunt May & Uncle Ben prints.
 */
function discardFromDeckPhrase(
  value: NonNullable<AbilityCost["discardFromDeck"]>,
  resolveContext: {
    readonly state: GameState;
    readonly deps: EngineDeps;
    readonly selfInstanceId: InstanceId;
    readonly controllerId: PlayerId;
  } | null,
): string {
  if (typeof value === "number") return `the top ${value} card${value === 1 ? "" : "s"}`;
  // "Discard up to 3 cards from the top of your deck →": a size the payer chooses (docs/phase7-wave8.md §3.55).
  if ("choose" in value) {
    const { min, max } = value.choose;
    return min <= 1 ? `up to ${max} cards from the top` : `${min} to ${max} cards from the top`;
  }
  if (value.kind !== "eventAmount") {
    if (resolveContext) {
      const { state, deps, selfInstanceId, controllerId } = resolveContext;
      const n = resolveValue(state, value, { selfInstanceId, controllerId, event: null, bindings: {}, deps }, deps);
      return `the top ${n} card${n === 1 ? "" : "s"}`;
    }
    if (value.kind === "conditional" && value.then.kind === "const" && value.else.kind === "const") {
      return `the top ${value.else.value} (${value.then.value} in alter-ego) cards`;
    }
  }
  return "however many cards it takes";
}

/**
 * A short, generic phrase for one cost, covering the shapes cycle 2's `either` branches and counter costs use.
 * `resolveContext` lets `discardFromDeck` show a `ValueSpec`'s real, resolved count; omit it only where there's no
 * game to resolve against.
 */
export function describeCost(
  cost: AbilityCost,
  resolveContext: {
    readonly state: GameState;
    readonly deps: EngineDeps;
    readonly selfInstanceId: InstanceId;
    readonly controllerId: PlayerId;
  } | null = null,
): string {
  const parts: string[] = [];
  if (cost.changeForm) parts.push(`change to ${cost.changeForm === "hero" ? "hero" : "alter-ego"} form`);
  if (cost.exhaustIdentity) parts.push("exhaust your hero");
  else if (cost.exhaustSelf) parts.push("exhaust this card");
  const everyone = eachPlayerPhrase(cost.eachPlayer);
  if (everyone) parts.push(everyone);
  if (cost.resources !== undefined) {
    parts.push(
      typeof cost.resources === "number"
        ? `spend ${cost.resources} resource${cost.resources === 1 ? "" : "s"} of any type`
        : `spend ${Object.entries(cost.resources)
            .filter(([, n]) => (n ?? 0) > 0)
            .map(([type, n]) => `${n} ${type}`)
            .join(", ")}`,
    );
  }
  if (cost.resourcesX) parts.push(`spend up to ${cost.resourcesX.max ?? "X"} resources of any type`);
  if (cost.spendCounters) {
    const { amount, counterType, upTo } = cost.spendCounters;
    // An amount read from the board (a value spec, 61009) is said as X rather than printed as an object.
    parts.push(
      typeof amount === "number"
        ? `remove ${upTo ? "up to " : ""}${amount} ${counterType} counter${amount === 1 ? "" : "s"}`
        : `remove X ${counterType} counters`,
    );
  }
  if (cost.dealEncounterCards) parts.push(`deal yourself ${cost.dealEncounterCards} facedown encounter card`);
  if (cost.discardFromDeck !== undefined) {
    parts.push(`discard ${discardFromDeckPhrase(cost.discardFromDeck, resolveContext)} of your deck`);
  }
  parts.push(...inPlayPickPhrase(cost));
  if (cost.damageSelf)
    parts.push(`take ${cost.damageSelf}${cost.damageSelfUnpreventable ? " unpreventable" : ""} damage`);
  if (cost.healIdentity) parts.push(`heal ${cost.healIdentity} damage from your identity`);
  if (cost.healCharacter) parts.push(`heal ${cost.healCharacter.amount} damage from a character you choose`);
  if (cost.discardSelf) parts.push("discard this card");
  return parts.length > 0 ? parts.join(", ") : "pay this cost";
}

/**
 * The either/or branch an action is paid on when the player is not asked which: the one branch `legalActions` lists as
 * payable. Without it the payment step reads the cost as the engine's default, the first branch, which may be the one
 * that cannot be paid. Sinking Ferry with too few [energy] left only "exhaust a hero or ally you control": after the
 * player picked the ally the board asked for two [energy] (issue #993). Undefined when there is a real choice (the
 * branch prompt answers it) or no either/or cost.
 */
export function impliedCostSelection(entry: LegalAction): CostSelection | undefined {
  const only = entry.costBranches?.length === 1 ? entry.costBranches[0] : undefined;
  return only === undefined ? undefined : { branch: only };
}

/**
 * The selection a payment step uses: what the player answered (a branch, a counter count) over the implied branch, so a
 * counter count asked on the one payable branch still carries that branch.
 */
export function mergedCostSelection(entry: LegalAction, picked?: CostSelection): CostSelection | undefined {
  const implied = impliedCostSelection(entry);
  const merged = implied || picked ? { ...implied, ...picked } : undefined;
  // The list is judged on the example's picks (`LegalAction.costX`). An X only one value can pay is never asked (`costChoicePromptFor`), so it is named here: the engine's own smallest,
  // sent with the play, and what a pick sized by X reads (`beginInPlayCostChoice`).
  const only = merged?.x === undefined ? onlyPayableX(entry, merged?.branch) : undefined;
  return only === undefined ? merged : { ...merged, x: only };
}

/** The X an either/or branch's cost (or the cost itself) can pay: `costXByBranch[branch]` when listed, else `costX`. */
function payableXs(entry: LegalAction, branch: number | undefined): readonly number[] {
  if (entry.costXByBranch && branch !== undefined) return entry.costXByBranch[branch] ?? [];
  // No branch named yet: the cost's own X (an either/or cost with its own outer `chooseX`), judged on the default branch.
  return entry.costX ?? [];
}

/** The one X the cost can pay on `branch`, or undefined when none or several can. */
function onlyPayableX(entry: LegalAction, branch: number | undefined): number | undefined {
  const named = branch ?? (entry.costBranches?.length === 1 ? entry.costBranches[0] : undefined);
  // With several branches and none named, the list is the default branch's: not the one the player will pay.
  if (entry.costXByBranch && named === undefined) return undefined;
  const xs = payableXs(entry, named);
  return xs.length === 1 ? xs[0] : undefined;
}

/**
 * A branch or counter-count prompt for this action, or null when there is nothing to ask: no `either`/"up to N"
 * cost at all, only one branch is payable right now, or the counter range has no real width (`min === max`, the
 * only case `legalActions` itself would already have answered unambiguously).
 */
export function costChoicePromptFor(
  state: GameState,
  deps: EngineDeps,
  entry: LegalAction,
  /**
   * What the payer has already answered. A cost can owe several answers (a branch, then a counter count, then X); the
   * next call skips each one already given, so the bar asks them in turn and the play is sent once all are in.
   * Engine-owned order: branch (it changes what the cost is), counter count, then X. `LegalAction.costX` is judged on
   * `example`'s picks: the first payable branch, with the most counters. The engine re-checks X when it pays, so an X
   * that branch cannot pay is refused there rather than guessed at here.
   */
  answered: CostSelection = {},
): CostChoicePrompt | null {
  if (answered.branch === undefined && entry.costBranches && entry.costBranches.length > 1) {
    const cost = actionAbilityCost(state, deps, entry.example.playerId, entry.action);
    const branches = cost?.either ?? [];
    const selfInstanceId = "instanceId" in entry.action ? entry.action.instanceId : null;
    const resolveContext = selfInstanceId
      ? { state, deps, selfInstanceId, controllerId: entry.example.playerId }
      : null;
    return {
      kind: "branch",
      options: entry.costBranches.map((branch) => ({
        branch,
        label: branches[branch] ? describeCost(branches[branch], resolveContext) : `option ${branch + 1}`,
      })),
    };
  }
  if (answered.counters === undefined && entry.costCounters && entry.costCounters.min < entry.costCounters.max) {
    const cost = actionAbilityCost(state, deps, entry.example.playerId, entry.action);
    // `costCounters` spans every branch, but the engine reads counters only from the cost (or the branch) that has an
    // "up to" removal: a branch without one is paid with no count, so none is asked for it.
    const branch = answered.branch ?? (entry.costBranches?.length === 1 ? entry.costBranches[0] : undefined);
    const upTo =
      cost?.spendCounters?.upTo === true
        ? cost.spendCounters
        : branch !== undefined
          ? cost?.either?.[branch]?.spendCounters?.upTo === true
            ? cost.either[branch]!.spendCounters
            : undefined
          : cost?.either?.find((b) => b.spendCounters?.upTo === true)?.spendCounters;
    if (upTo) {
      return { kind: "counters", min: entry.costCounters.min, max: entry.costCounters.max, label: upTo.counterType };
    }
  }
  // "Deal X damage to a character you control →" (`LegalAction.costX`, #1172): asked whenever more than one X can be
  // paid, so the engine's default (the smallest) is never taken for the player. Only the payable values are offered:
  // the list can have gaps (an X that would ask for more than can be paid in between).
  // On an either/or cost the X is the answered branch's own (`costXByBranch`, review of PR #1204: a `chooseX` written
  // inside one branch, asked after the branch); with no list, or no branch known yet, the cost's own (`costX`).
  const xs = [
    ...payableXs(entry, answered.branch ?? (entry.costBranches?.length === 1 ? entry.costBranches[0] : undefined)),
  ].sort((a, b) => a - b);
  if (answered.x === undefined && xs.length > 1)
    return { kind: "counters", min: xs[0]!, max: xs[xs.length - 1]!, label: "X", selects: "x", values: xs };
  return null;
}

/**
 * A counter type as a player reads it: the engine's `allPurpose` is "all-purpose" ("genérico" in Spanish). Other types
 * are the card's own words (a Uses keyword's "charge"), shown as the card data names them.
 */
const counterTypeName = (type: string): string =>
  type === "allPurpose" ? t("costChoice.counterTypes.allPurpose") : type;

/** Every way of taking `amount` counters from what a card holds, `byType`, the card's own order kept. */
function counterSplits(
  byType: Readonly<Record<string, number>>,
  amount: number,
): readonly Readonly<Record<string, number>>[] {
  const types = Object.entries(byType);
  const splits: Record<string, number>[] = [];
  const walk = (index: number, left: number, taken: Record<string, number>): void => {
    if (index === types.length) {
      if (left === 0) splits.push(taken);
      return;
    }
    const [type, held] = types[index]!;
    for (let n = Math.min(held, left); n >= 0; n -= 1)
      walk(index + 1, left - n, n > 0 ? { ...taken, [type]: n } : taken);
  };
  walk(0, amount, {});
  return splits;
}

/**
 * The question a play or an ability use about to be sent still owes its payer: which counters its "remove a counter of
 * any type" cost takes, when its card holds more than one type and fewer go than it holds (Energy Surge on a Uses
 * upgrade with its last Uses counter and an all-purpose one: the Uses counter going discards it; RRG 1.8 "Uses",
 * p. 46). The engine says whether there is a choice (`anyCounterCostChoice`), with the command's own picks. Null when
 * there is none, or the command already names the types.
 */
export function counterTypesPromptFor(state: GameState, deps: EngineDeps, command: Command): CostChoicePrompt | null {
  if (command.type !== "useAbility" && command.type !== "playCard") return null;
  if (command.costSelection?.counterTypes !== undefined) return null;
  const source = command.cardInstanceId;
  const cost =
    command.type === "useAbility"
      ? deps.abilities[command.abilityId]?.cost
      : actionAbilityCost(state, deps, command.playerId, { kind: "playCard", instanceId: source }, command.abilityId);
  const choice = anyCounterCostChoice(
    state,
    deps,
    source,
    command.playerId,
    cost,
    command.costChoices ?? {},
    command.costSelection ?? {},
  );
  if (!choice) return null;
  const options = counterSplits(choice.byType, choice.amount).map((counterTypes) => ({
    counterTypes,
    label: Object.entries(counterTypes)
      .map(([type, n]) => t("costChoice.counterTypes.option", { count: n, type: counterTypeName(type) }))
      .join(" + "),
  }));
  return options.length > 1 ? { kind: "counterTypes", options } : null;
}

/** The command with the payer's answer to `counterTypesPromptFor` in its cost selection. */
export function withCounterTypes(command: Command, counterTypes: Readonly<Record<string, number>>): Command {
  if (command.type !== "useAbility" && command.type !== "playCard") return command;
  return { ...command, costSelection: { ...command.costSelection, counterTypes } };
}
