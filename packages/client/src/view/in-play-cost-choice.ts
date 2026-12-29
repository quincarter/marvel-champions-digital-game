/**
 * Choosing which cards in play pay a cost that has a real choice in it (RRG 1.8 "Cost", p. 13: a cost's choices are the
 * player's). "Exhaust your hero and any number of X-MEN allies →" (Mutant Peacekeepers, 34018), "Exhaust 1-3 SHIELD
 * cards" (Spider-Man's Morales kit), "Discard an upgrade you control →" with three upgrades out: each is an
 * `InPlayCostPick` (`min`, an optional `max`, a query), and `legalActions`' example command answers it with the
 * first `min` candidates, which is only a proof that some payment works. Before this, the board sent that example,
 * so the player never saw a question and never got to say "these two allies, not that one".
 *
 * Which cards could pay is the engine's own answer (`inPlayCostCandidates`), and so is the range (`InPlayCostPick`):
 * this module restates no rule. It tracks the picks, words the question and a live preview, and builds the
 * `costChoices` the engine's own payment then judges (`tryPayment`, `PaymentContext.costChoices`).
 *
 * One slot is asked at a time, in the cost's own order ("an [Avenger] character and a [Guardian] character" is two
 * slots); a card taken by an earlier slot is not offered to a later one, and a slot with only one possible answer is
 * not asked at all (the engine's own default stands, `forced` below).
 */

import {
  activeAbilityRefs,
  characterProfile,
  choiceId,
  inPlayCostCandidates,
  inPlayPicksOf,
  minimumChosenX,
  PRINTED_X_VAR,
  resolveValue,
  statusPickUnits,
  type AbilityCost,
  type AbilityDefinition,
  type CostChoices,
  type CostSelection,
  type EngineDeps,
  type GameState,
  type InPlayCombined,
  type InPlayCostMode,
  type InstanceId,
  type LegalAction,
  type PendingChoice,
  type PlayerId,
  type ValueSpec,
} from "@mc/engine";
import type { AbilityId } from "@mc/content";
import { actionAbilityCost } from "./cost-choice-model.js";
import { cardName } from "./names.js";
import { t, tPlural } from "../i18n/translate.js";

/** One pick of the cost that is the player's to make. */
export interface InPlayCostSlot {
  readonly slot: string;
  readonly mode: InPlayCostMode;
  readonly min: number;
  /** The most the cost takes: its printed cap, or every candidate when it has none ("any number"). */
  readonly max: number;
  /** True when the cost prints no cap, so the question reads "any number" rather than a count. */
  readonly uncapped: boolean;
  /** The count the cost binds to a variable (`bind`), for a preview that scales with it. */
  readonly bind?: string;
  /**
   * "With a combined THW greater than attached enemy's SCH" (`InPlayCostPick.combined`): the stat the picks add up and the
   * number the total must exceed, read as the engine reads it for this ability's card and payer. Absent for a pick with
   * no such threshold.
   */
  readonly combined?: { readonly stat: "atk" | "thw" | "def" | "rec" | "sch"; readonly moreThan: number };
  readonly candidates: readonly InstanceId[];
}

export interface InPlayCostChoiceState {
  readonly action: LegalAction;
  /** The paying seat. */
  readonly playerId: PlayerId;
  /** The card whose cost this is. */
  readonly source: InstanceId;
  readonly slots: readonly InPlayCostSlot[];
  /** The slot being answered. */
  readonly index: number;
  /** Each slot's picks so far, keyed by slot name; a slot not yet reached has none. */
  readonly picks: Readonly<Record<string, readonly InstanceId[]>>;
}

/** The Action ability an entry's play names (`playCard.abilityId`), when the player chose one of an event's several. */
export const playedAbilityOf = (entry: LegalAction): AbilityId | undefined =>
  entry.example.type === "playCard" ? entry.example.abilityId : undefined;

/** The ability whose cost an action pays: a used ability, or an event's action-triggered ability when it is played. */
function abilityOf(
  state: GameState,
  deps: EngineDeps,
  action: LegalAction["action"],
  abilityId?: AbilityId,
): AbilityDefinition | undefined {
  if (action.kind === "useAbility") return deps.abilities[action.abilityId];
  if (action.kind !== "playCard") return undefined;
  for (const ref of activeAbilityRefs(state, action.instanceId)) {
    if (abilityId !== undefined && ref.id !== abilityId) continue;
    const definition = deps.abilities[ref.id];
    if (definition?.trigger.kind === "action") return definition;
  }
  return undefined;
}

/** More X than any hand pays for: how far a pick sized by X is probed (`countedPickRange`). */
const X_PICK_PROBE = 30;

/**
 * The sizes a pick sized by a value can take (`InPlayCostPick.count`). Two Xs size it, as the engine's `planCost` binds
 * them: a chosen X (`chooseX`, `selection.x`: the player's answer to the X prompt, bound under its own name), which is
 * known by now and so fixes the size, and the X printed on an event's cost (Radiate), which the pick itself names:
 * probed from the card's least (`minimumChosenX`) as the engine sizes it (`sizeCostPicks`), the payment step then holding X
 * to the number picked. Null when no X gives a size of at least 1.
 */
function countedPickRange(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  action: LegalAction["action"],
  cost: AbilityCost,
  abilityId: AbilityId | undefined,
  selection: CostSelection | undefined,
): { readonly min: number; readonly max: number } | null {
  if (action.kind !== "playCard" && action.kind !== "useAbility") return null;
  // A chosen X not yet answered leaves the size unknown. The controller asks X first, or names the one X that can be
  // paid (`mergedCostSelection`), before this picker opens.
  if (cost.chooseX && selection?.x === undefined) return null;
  const count = cost.chooseTargets?.count;
  if (!count) return null;
  const chosen: Record<string, number> =
    cost.chooseX && selection?.x !== undefined ? { [cost.chooseX.bind]: selection.x } : {};
  // As `sizeCostPicks` reads it: the count under these vars, floored (a count below 1 chooses nothing). Costs the
  // engine adds to the plan's vars before sizing (a selected cost's `vars`, `planCost`) are not read here.
  const sizeAt = (vars: Readonly<Record<string, number>>): number => {
    const context = {
      selfInstanceId: action.instanceId,
      controllerId: playerId,
      event: null,
      bindings: {},
      vars,
      deps,
    };
    return Math.max(0, Math.floor(resolveValue(state, count, context, deps)));
  };
  const least = action.kind === "playCard" ? minimumChosenX(state, deps, action.instanceId, abilityId) : 0;
  const sizes =
    action.kind === "playCard"
      ? Array.from({ length: X_PICK_PROBE + 1 }, (_, i) => sizeAt({ ...chosen, [PRINTED_X_VAR]: least + i }))
      : [sizeAt(chosen)];
  const sized = sizes.filter((n) => n >= 1);
  return sized.length === 0 ? null : { min: Math.min(...sized), max: Math.max(...sized) };
}

/**
 * The cost an either/or cost pays on `branch` (the player's pick, `CostSelection.branch`), the engine's own merge
 * (`selectCost`: the common parts with the branch's). With no pick, the branch the engine would pay: the example's own,
 * else the first one `legalActions` lists as payable. A cost with no either/or is itself.
 */
export function costOnBranch(
  cost: AbilityCost | undefined,
  action: LegalAction,
  branch?: number,
): AbilityCost | undefined {
  if (!cost?.either) return cost;
  const { either, ...common } = cost;
  const example = action.example;
  const picked =
    branch ??
    ((example.type === "playCard" || example.type === "useAbility") && example.costSelection?.branch !== undefined
      ? example.costSelection.branch
      : (action.costBranches?.[0] ?? 0));
  return { ...common, ...either[picked] };
}

/**
 * The picker for an action whose cost leaves a choice among cards in play, or null when it does not: no such cost,
 * every pick forced (exactly `min` candidates), or an "each" pick (the cost takes every matching card, nothing to say).
 */
export function beginInPlayCostChoice(
  state: GameState,
  deps: EngineDeps,
  action: LegalAction,
  /** What the payer has answered so far: the branch, counters and X (`CostSelection`), which size and shape the pick. */
  selection?: CostSelection,
): InPlayCostChoiceState | null {
  const ref = action.action;
  if (ref.kind !== "playCard" && ref.kind !== "useAbility") return null;
  const playerId = action.example.playerId;
  const abilityId = playedAbilityOf(action);
  const cost = costOnBranch(actionAbilityCost(state, deps, playerId, ref, abilityId), action, selection?.branch);
  // A pick sized by X (`InPlayCostPick.count`): any size an X could give, the most the table offers at the top.
  const counted = cost?.chooseTargets?.count
    ? countedPickRange(state, deps, playerId, ref, cost, abilityId, selection)
    : null;
  const found = inPlayPicksOf(cost).map(({ mode, pick }) => ({
    mode,
    pick,
    // A status pick offers each status card, so a character holding two is a candidate twice (#1172).
    candidates: statusPickUnits(state, pick, inPlayCostCandidates(state, deps, ref.instanceId, playerId, mode, pick)),
  }));
  const asked = found.filter(
    ({ pick, candidates }) =>
      !pick.each && candidates.length > (pick.count !== undefined && counted ? counted.min : pick.min),
  );
  if (asked.length === 0) return null;
  // Cards the unasked picks already use (the engine's own default for a forced pick, every card an "each" pick takes)
  // cannot also pay an asked one: one card pays one part of a cost (RRG 1.8 "Cost", p. 13).
  const defaults: CostChoices =
    (action.example.type === "playCard" || action.example.type === "useAbility") && action.example.costChoices
      ? action.example.costChoices
      : {};
  const forced = new Set<InstanceId>();
  for (const entry of found) {
    if (asked.includes(entry)) continue;
    for (const id of entry.pick.each ? entry.candidates : (defaults[entry.pick.slot] ?? [])) forced.add(id);
  }
  const slots = asked.map(({ mode, pick, candidates }): InPlayCostSlot => {
    const offered = candidates.filter((id) => !forced.has(id));
    const range = pick.count !== undefined && counted ? counted : null;
    return {
      slot: pick.slot,
      mode,
      min: range?.min ?? pick.min,
      max: Math.min(range?.max ?? pick.max ?? offered.length, offered.length),
      uncapped: range === null && pick.max === undefined,
      ...(pick.bind ? { bind: pick.bind } : {}),
      ...(pick.combined ? { combined: combinedOf(state, deps, ref.instanceId, playerId, pick.combined) } : {}),
      candidates: offered,
    };
  });
  return { action, playerId, source: ref.instanceId, slots, index: 0, picks: {} };
}

/** The number a combined total must exceed, resolved with the ability's card as "self" and the payer as "you". */
function combinedOf(
  state: GameState,
  deps: EngineDeps,
  source: InstanceId,
  playerId: PlayerId,
  combined: InPlayCombined,
): NonNullable<InPlayCostSlot["combined"]> {
  const moreThan = resolveValue(
    state,
    combined.moreThan,
    { selfInstanceId: source, controllerId: playerId, event: null, bindings: {}, deps },
    deps,
  );
  return { stat: combined.stat, moreThan };
}

/** The picks' total of a combined stat as each stands in play (a dash, or no such power, adds 0), the engine's own `characterProfile`. */
export function combinedTotal(
  state: GameState,
  deps: EngineDeps,
  slot: InPlayCostSlot,
  picked: readonly InstanceId[],
): number {
  const stat = slot.combined?.stat;
  if (!stat) return 0;
  return picked.reduce((sum, id) => sum + (characterProfile(state, id, deps)?.[stat] ?? 0), 0);
}

const currentSlot = (choice: InPlayCostChoiceState): InPlayCostSlot => choice.slots[choice.index]!;

/** The cards the current slot may still take: its candidates, less those an earlier slot already picked. */
export function offeredNow(choice: InPlayCostChoiceState): readonly InstanceId[] {
  const earlier = new Set(choice.slots.slice(0, choice.index).flatMap(({ slot }) => choice.picks[slot] ?? []));
  return currentSlot(choice).candidates.filter((id) => !earlier.has(id));
}

/**
 * Adds or removes one card from the current slot. A card not offered, or one past the cap, changes nothing. A card
 * offered more than once (a status pick's character holding several status cards) is added again until it is picked
 * as often as it is offered, and the click after that removes it.
 */
export function toggleInPlayPick(choice: InPlayCostChoiceState, id: InstanceId): InPlayCostChoiceState {
  const slot = currentSlot(choice);
  const offered = offeredNow(choice).filter((other) => other === id).length;
  if (offered === 0) return choice;
  const picked = choice.picks[slot.slot] ?? [];
  const taken = picked.filter((p) => p === id).length;
  if (taken < offered && picked.length < slot.max) {
    return { ...choice, picks: { ...choice.picks, [slot.slot]: [...picked, id] } };
  }
  if (taken === 0) return choice;
  return { ...choice, picks: { ...choice.picks, [slot.slot]: picked.filter((p) => p !== id) } };
}

/** A card's option id on the sheet: its instance id, or `<id>#2` for its second status card (as `askCostPick`). */
const unitOptionIds = (ids: readonly InstanceId[]): readonly string[] =>
  ids.map((id, index) => {
    const nth = ids.slice(0, index).filter((other) => other === id).length;
    return nth === 0 ? id : `${id}#${nth + 1}`;
  });

/**
 * Whether the current slot's picks are a count its cost takes, and, for a cost with a combined threshold, a total that
 * exceeds it: the engine refuses a short pick, so Confirm waits rather than sending one.
 */
export function slotAnswered(choice: InPlayCostChoiceState, state: GameState, deps: EngineDeps): boolean {
  const slot = currentSlot(choice);
  const picked = choice.picks[slot.slot] ?? [];
  if (picked.length < slot.min || picked.length > slot.max) return false;
  if (slot.combined) return combinedTotal(state, deps, slot, picked) > slot.combined.moreThan;
  return true;
}

/** True when the current slot is the last one asked, so confirming it sends the play. */
export const isLastSlot = (choice: InPlayCostChoiceState): boolean => choice.index >= choice.slots.length - 1;

/** The next slot, once the current one is answered. The same state when it is not, or when none is left. */
export function advanceInPlayCostChoice(
  choice: InPlayCostChoiceState,
  state: GameState,
  deps: EngineDeps,
): InPlayCostChoiceState {
  if (!slotAnswered(choice, state, deps) || isLastSlot(choice)) return choice;
  return { ...choice, index: choice.index + 1 };
}

/** The `costChoices` the picks make: only the slots that were asked, the engine's own default standing for the rest. */
export function costChoicesOf(choice: InPlayCostChoiceState): CostChoices {
  return Object.fromEntries(choice.slots.map(({ slot }) => [slot, choice.picks[slot] ?? []]));
}

const VERB: Readonly<Record<InPlayCostMode, string>> = {
  exhaust: "exhaust",
  ready: "ready",
  discard: "discard",
  return: "return to hand",
  damage: "damage",
  flip: "flip",
  status: "discard a status card from",
  choose: "choose",
};

/** What the cost is doing to the cards, as a verb for "Choose cards to …". */
export const verbOf = (mode: InPlayCostMode): string => VERB[mode];

/**
 * "how many" in a few words: "any number", "up to 3", "1-3" or an exact "2". `max` is the real ceiling given the
 * cards on the table, so "any number" with two cards out still reads "any number": the cost's own words.
 */
export function rangeText(slot: InPlayCostSlot): string {
  if (slot.uncapped) return slot.min <= 1 ? "any number" : `${slot.min} or more`;
  if (slot.min === slot.max) return `${slot.min}`;
  return slot.min === 0 ? `up to ${slot.max}` : `${slot.min}-${slot.max}`;
}

/** Whether `node` mentions one of the slots (`chosen(slot)`) or counts (`var`) the picks bind. */
function mentions(node: unknown, slots: ReadonlySet<string>, vars: ReadonlySet<string>): boolean {
  if (Array.isArray(node)) return node.some((item) => mentions(item, slots, vars));
  if (node === null || typeof node !== "object") return false;
  const record = node as Record<string, unknown>;
  if (record.kind === "slot" && typeof record.slot === "string" && slots.has(record.slot)) return true;
  if (record.kind === "var" && typeof record.name === "string" && vars.has(record.name)) return true;
  return Object.values(record).some((value) => mentions(value, slots, vars));
}

/** The unit an effect's amount is in, for the effects that do not name one themselves (`divide` names `what`). */
type AmountUnit = "cards" | "damage" | "threat" | "healing";

const UNIT_OF_KIND: Readonly<Record<string, AmountUnit>> = {
  draw: "cards",
  dealDamage: "damage",
  attack: "damage",
  removeThreat: "threat",
  thwart: "threat",
  heal: "healing",
  // What a `divide` says it shares out.
  damage: "damage",
  threat: "threat",
};

/** The first effect amount that scales with the picks ("remove X threat"), with the unit the effect names. */
function scaledAmount(
  node: unknown,
  slots: ReadonlySet<string>,
  vars: ReadonlySet<string>,
): { readonly amount: ValueSpec; readonly unit: AmountUnit | null } | null {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = scaledAmount(item, slots, vars);
      if (found) return found;
    }
    return null;
  }
  if (node === null || typeof node !== "object") return null;
  const record = node as Record<string, unknown>;
  const amount = record.amount;
  if (amount !== null && typeof amount === "object" && mentions(amount, slots, vars)) {
    const word = typeof record.what === "string" ? record.what : record.kind;
    const unit = typeof word === "string" ? (UNIT_OF_KIND[word] ?? null) : null;
    return { amount: amount as ValueSpec, unit };
  }
  for (const value of Object.values(record)) {
    const found = scaledAmount(value, slots, vars);
    if (found) return found;
  }
  return null;
}

/**
 * "X = 5 threat": what the effect would do with the picks made so far, where its amount scales with them (Mutant
 * Peacekeepers' "X is the total THW of those characters", a count bound by `bind`). The number is the engine's own
 * `resolveValue` over the card's own effect, with the picks bound exactly as paying would bind them. Null when no
 * effect scales with the picks, or the number cannot be read yet.
 */
export function previewOf(state: GameState, deps: EngineDeps, choice: InPlayCostChoiceState): string | null {
  const definition = abilityOf(state, deps, choice.action.action, playedAbilityOf(choice.action));
  if (!definition) return null;
  const slots = new Set(choice.slots.map(({ slot }) => slot));
  const vars = new Set(choice.slots.flatMap(({ bind }) => (bind ? [bind] : [])));
  const found = scaledAmount(definition.effects, slots, vars);
  if (!found) return null;
  const bindings = Object.fromEntries(choice.slots.map(({ slot }) => [slot, choice.picks[slot] ?? []]));
  const counts = Object.fromEntries(
    choice.slots.flatMap(({ slot, bind }) => (bind ? [[bind, (choice.picks[slot] ?? []).length] as const] : [])),
  );
  try {
    const value = resolveValue(
      state,
      found.amount,
      { selfInstanceId: choice.source, controllerId: choice.playerId, event: null, bindings, vars: counts, deps },
      deps,
    );
    return found.unit ? t(`choice.payCards.x.${found.unit}`, { count: value }) : `X = ${value}`;
  } catch {
    return null;
  }
}

/** "Combined THW 3, need more than 4", then "Combined THW 5, more than 4" once the total beats it. */
export const combinedLine = (combined: { stat: string; total: number; moreThan: number }): string =>
  t(combined.total > combined.moreThan ? "choice.payCards.combinedMet" : "choice.payCards.combinedShort", combined);

/** "Choose a card to exhaust", with "(1 of 2)" for a cost that asks more than once. */
export function inPlayCostTitle(slot: InPlayCostSlot, step: InPlayCostChoiceView["step"], many: boolean): string {
  const title = tPlural(`choice.payCards.${slot.mode}`, many ? 2 : 1);
  return step.total > 1 ? t("choice.payCards.step", { title, step: step.index + 1, total: step.total }) : title;
}

/** The picker as the board draws it. */
export interface InPlayCostChoiceView {
  /** The card whose cost this is. */
  readonly subject: string;
  readonly source: InstanceId;
  /** "exhaust", "discard": what the cost does to the picked cards. */
  readonly verb: string;
  readonly slot: InPlayCostSlot;
  /** Which slot of how many, for a cost with several picks; `total` is 1 for the usual single pick. */
  readonly step: { readonly index: number; readonly total: number };
  readonly offered: readonly InstanceId[];
  readonly picked: ReadonlySet<InstanceId>;
  /** "PICKED 2 (any number)". */
  readonly summary: string;
  readonly preview: string | null;
  /** The running total of a combined stat against the number it must exceed (`InPlayCostPick.combined`); null for a cost with none. */
  readonly combined: {
    readonly stat: string;
    readonly total: number;
    readonly moreThan: number;
    readonly met: boolean;
  } | null;
  readonly canConfirm: boolean;
  /** Why Confirm is not yet available, in a few words; null when it is. */
  readonly reason: string | null;
  /** "Confirm" on the last slot, "Next" before it. */
  readonly confirmLabel: string;
}

export function inPlayCostChoiceView(
  state: GameState,
  deps: EngineDeps,
  choice: InPlayCostChoiceState,
): InPlayCostChoiceView {
  const slot = currentSlot(choice);
  const picked = choice.picks[slot.slot] ?? [];
  const canConfirm = slotAnswered(choice, state, deps);
  const short = slot.min - picked.length;
  const combined = slot.combined
    ? {
        stat: slot.combined.stat.toUpperCase(),
        total: combinedTotal(state, deps, slot, picked),
        moreThan: slot.combined.moreThan,
      }
    : null;
  const preview = previewOf(state, deps, choice);
  return {
    subject: cardName(state, choice.source),
    source: choice.source,
    verb: verbOf(slot.mode),
    slot,
    step: { index: choice.index, total: choice.slots.length },
    offered: offeredNow(choice),
    picked: new Set(picked),
    summary: `PICKED ${picked.length} (${rangeText(slot)})`,
    // The running total beside the number to beat, in words: "Combined THW 3, need more than 4" until it is beaten.
    preview: combined ? [combinedLine(combined), preview].filter(Boolean).join(" · ") : preview,
    combined: combined ? { ...combined, met: combined.total > combined.moreThan } : null,
    canConfirm,
    reason: canConfirm
      ? null
      : short > 0
        ? t("choice.payCards.short", { count: short })
        : combined
          ? t("choice.payCards.combined", { stat: combined.stat, count: combined.moreThan })
          : null,
    confirmLabel: isLastSlot(choice) ? "Confirm" : "Next",
  };
}

/** `abilityOf`'s ability by id, for the sheet's prompt. */
export function abilityIdOf(state: GameState, deps: EngineDeps, entry: LegalAction): AbilityId | null {
  const action = entry.action;
  if (action.kind === "useAbility") return action.abilityId;
  if (action.kind !== "playCard") return null;
  const played = playedAbilityOf(entry);
  if (played !== undefined) return played;
  const ref = activeAbilityRefs(state, action.instanceId).find((r) => deps.abilities[r.id]?.trigger.kind === "action");
  return ref?.id ?? null;
}

/**
 * The current slot as a decision for the choice sheet (`scenes/choice.ts`): the same `chooseCostCards` question the
 * engine raises for an interrupt's or response's cost, so an action's cost pick reads and works like every other
 * decision (full card faces, the source card, Peek at table, Back out; issue #991). The answer is the picked cards'
 * instance ids (`withSlotPicks`); the client still sends them as the play's `costChoices`, never as a choice answer.
 */
export function inPlayCostPendingChoice(
  state: GameState,
  deps: EngineDeps,
  choice: InPlayCostChoiceState,
): PendingChoice | null {
  const slot = currentSlot(choice);
  const abilityId = abilityIdOf(state, deps, choice.action);
  if (abilityId === null) return null;
  const offered = offeredNow(choice);
  return {
    choiceId: choiceId(`local-cost:${choice.source}:${choice.index}`),
    playerId: choice.playerId,
    prompt: { kind: "chooseCostCards", instanceId: choice.source, abilityId, slot: slot.slot, mode: slot.mode },
    minSelections: slot.min,
    maxSelections: Math.min(slot.max, offered.length),
    options: unitOptionIds(offered).map((optionId, index) => {
      const id = offered[index]!;
      return { optionId, label: cardName(state, id), ref: { kind: "card", instanceId: id } };
    }),
    frameId: null,
    ordered: false,
    soleDecider: false,
    authority: "player",
  };
}

/** The current slot answered with exactly these cards (the sheet's selection); cards not offered are left out. */
export function withSlotPicks(choice: InPlayCostChoiceState, ids: readonly string[]): InPlayCostChoiceState {
  const units = offeredNow(choice);
  const offered = new Set<string>(unitOptionIds(units));
  const slot = currentSlot(choice);
  // An option id is an instance id, or `<id>#n` for a status pick's nth status card on it.
  const picks = ids
    .filter((id) => offered.has(id))
    .slice(0, slot.max)
    .map((id) => id.replace(/#\d+$/, "") as InstanceId);
  return { ...choice, picks: { ...choice.picks, [slot.slot]: picks } };
}
