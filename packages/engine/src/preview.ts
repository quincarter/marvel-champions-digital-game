/**
 * "What would this command do?" — an outcome preview, computed by running the command through the engine and throwing
 * the resulting state away.
 *
 * This is the same trick `legalActions` uses to decide legality (`legal.ts`'s `probe`), and it works for the same
 * reason: `applyCommand` is pure and `Ctx.state` is *replaced*, never mutated, so a probe cannot touch the caller's
 * state — its RNG included, since `RngState` is a field of `GameState`. A preview is a query. It never enters a
 * `GameLog`, never advances `rng`/`nextChoiceSeq`/`nextFrameSeq`, and is invisible to `replay()`.
 *
 * **The diff is the events, with totals read off the two states.** A numeric diff of `instances` can say
 * `damage: 9 → 14` but cannot say *why*; the engine already emits the distinctions a player asks about —
 * `damagePrevented{reason:"tough"}`, `overkillSpilled`, `threatRemovalBlocked`, `uniqueEntryBlocked`,
 * `leavePlayBlocked`, `activationSkipped` — and events carry order, which a state diff does not. So `events` is the
 * probe's own event list and `counters` is before/after for each instance those events named, read through the same
 * selectors the live board reads. Nothing here is recomputed and no rule is restated: `OutcomePreview` contains no
 * prose and no arithmetic of its own.
 *
 * **What it will not tell you.** A preview stops rather than peek — see `PreviewStop` and `truncate` below. It also
 * never auto-answers a nested choice: that would be the engine deciding, and would be wrong exactly when the answer
 * matters. A client that wants "and then, whichever you pick, …" calls `preview` again on each answer.
 *
 * A preview is what happens *if nobody responds*: an optional interrupt/response window parks a choice and stops the
 * preview there, while a *forced* one resolves inside it (RRG 1.8 "Ability", p. 5, simultaneous timing priority;
 * "Attack (Enemy Activation)" step 6, p. 9) — correct, because a forced ability is mandatory and public, and whether
 * another player will spend a card is not something the engine may predict.
 */

import { DEFAULT_DEPS, type EngineDeps } from "./abilities.js";
import type { ChoicePrompt } from "./choices.js";
import type { Command } from "./commands.js";
import { applyCommand } from "./engine.js";
import type { EngineErrorCode } from "./errors.js";
import type { GameEvent, GameEventType } from "./events.js";
import type { InstanceId, PlayerId } from "./ids.js";
import {
  activationStat,
  characterProfile,
  characterStat,
  getInstance,
  mainSchemeValue,
  maxHitPoints,
  remainingHitPoints,
  mainSchemeStateOf,
} from "./query.js";
import { attackExtraDamageAgainst } from "./rules.js";
import { heldBoostCardsOf, villainousFriendlyCharacter } from "./resolve/villainous.js";
import { activationStatCeiling } from "./modifiers.js";
import { cardsInPlay, categoriesOf, hitPointFloor } from "./select.js";
import type { GameOutcome, GameState, StatusCounts } from "./state.js";
import { faceHidden, hiddenPileCardIds, zoneHidden } from "./visibility.js";

/** Where a preview stopped, and why. */
export type PreviewStop =
  /** The command ran to the end. `events` is the whole story. */
  | { readonly kind: "complete" }
  /** The command parked a decision. Everything before it is certain; what comes after depends on the answer. */
  | {
      readonly kind: "choice";
      readonly playerId: PlayerId;
      readonly prompt: ChoicePrompt;
      /** RRG 1.8 "Peril" (p. 32): only this player may decide, and nobody else may respond. */
      readonly soleDecider: boolean;
    }
  /**
   * The rest depends on information the deciding player may not see. `events` is a certain prefix; `at` is the kind
   * of the event the preview stopped *at*, which is **not** included in `events`.
   */
  | { readonly kind: "hiddenInformation"; readonly at: GameEventType }
  /** The engine refused the command, with its own code and message — the same pair `legalActions` reports. */
  | { readonly kind: "rejected"; readonly reason: EngineErrorCode; readonly message: string };

/** Every counter a preview panel words a target's row from, on one card, at one moment. */
export interface CounterSnapshot {
  readonly inPlay: boolean;
  readonly damage: number;
  /** Null for anything without hit points (a scheme, an upgrade, an event being played). */
  readonly remainingHitPoints: number | null;
  readonly maxHitPoints: number | null;
  /**
   * Present only while a `consideredRemainingHp` rule covers the character (docs/phase7-wave8.md §3.10): the hit points
   * it is considered to have at least, whatever the dial (`remainingHitPoints`) reads. Why nobody fell at zero.
   */
  readonly consideredHp?: number;
  /**
   * Null for a card that is not a scheme and holds no threat on either side of the command. A character or obligation
   * can hold threat (Hinder X, card text; docs/phase7-wave6.md §3.59), and then shows it like a scheme.
   */
  readonly threat: number | null;
  /** The main scheme's target threat — the value that completes it. Null for anything else (RRG 1.8 "Scheme", p. 39). */
  readonly threatLimit: number | null;
  readonly exhausted: boolean;
  readonly statuses: StatusCounts;
}

export interface PreviewCounter {
  readonly instanceId: InstanceId;
  readonly before: CounterSnapshot;
  readonly after: CounterSnapshot;
}

/**
 * A basic attack or thwart whose value waits on facedown boost cards (RRG 1.8 "Villainous", p. 47: the card is given
 * facedown as the power is used and turned faceup only as it resolves; a card held for the character's basic powers,
 * ruling September 10, 2026 - Ruling 3 (A), likewise). What those cards add is hidden until then (their icons, any
 * Boost ability, amplify), so the preview stops at them (issue #1414) and reports the part it may: the stat powering
 * the use as it stands at that point, and how many facedown cards add "+ ?" to it. It is the power's stat, not its
 * outcome: a tough status, a Boost ability or a later effect can still change what the power does.
 */
export interface BoostedPowerPreview {
  readonly characterInstanceId: InstanceId;
  readonly power: "attack" | "thwart";
  /** The stat actually powering the use: a thwart against an Assault scheme, or with `useAtk`, uses ATK. */
  readonly stat: "atk" | "thw";
  /** That stat before any boost card, as the use reads it. */
  readonly value: number;
  /**
   * An attack's additional damage against its target (`attackExtraDamageAgainst`, `RuleSpec attacksDealExtraDamage`):
   * a damage bonus added outside the stat and its cap, not ATK. Present only when above 0.
   */
  readonly extraDamage?: number;
  /** The facedown boost cards this use turns faceup: those held for its basic powers, and villainous's one. */
  readonly facedownBoostCards: number;
}

export interface OutcomePreview {
  readonly stop: PreviewStop;
  /** The probe's own events, in order, truncated where the outcome starts depending on hidden information. */
  readonly events: readonly GameEvent[];
  /** Before/after for every instance `events` named, in first-mention order. */
  readonly counters: readonly PreviewCounter[];
  /** The game's outcome if this command would end it — null whenever the preview was truncated or rejected. */
  readonly outcome: GameOutcome | null;
  /** Only on a truncated preview of a basic attack or thwart that resolves facedown boost cards. */
  readonly boostedPower?: BoostedPowerPreview;
}

const EMPTY_STATUSES: StatusCounts = { stunned: 0, confused: 0, tough: 0 };

function snapshot(state: GameState, id: InstanceId, deps: EngineDeps, showThreat: boolean): CounterSnapshot {
  const instance = getInstance(state, id);
  if (!instance) {
    return {
      inPlay: false,
      damage: 0,
      remainingHitPoints: null,
      maxHitPoints: null,
      threat: null,
      threatLimit: null,
      exhausted: false,
      statuses: EMPTY_STATUSES,
    };
  }
  const mainScheme = mainSchemeStateOf(state, id);
  // A character's hit points only: `characterProfile` is what decides whether this card has any at all.
  const hasHitPoints = characterProfile(state, id, deps) !== undefined;
  const floor = hasHitPoints ? hitPointFloor(state, id, deps) : undefined;
  return {
    inPlay: cardsInPlay(state).includes(id),
    damage: instance.damage,
    remainingHitPoints: hasHitPoints ? (remainingHitPoints(state, id, deps) ?? null) : null,
    maxHitPoints: hasHitPoints ? (maxHitPoints(state, id, deps) ?? null) : null,
    ...(floor !== undefined ? { consideredHp: floor } : {}),
    threat: showThreat ? instance.threat : null,
    threatLimit: mainScheme ? mainSchemeValue(state, "targetThreat", deps, mainScheme) : null,
    exhausted: instance.exhausted,
    statuses: instance.statuses,
  };
}

/**
 * Every instance id an event names, wherever it names it.
 *
 * A structural walk rather than a per-event-kind list on purpose: a new event kind gets the truncation rule for free,
 * and there is no table to forget to update. An id is anything that is a key of `instances` — including an option id
 * inside a `choiceRequested`, which is exactly a card the choice is offering.
 */
function namedInstances(event: GameEvent, state: GameState, into: Set<string>): void {
  const walk = (value: unknown): void => {
    if (typeof value === "string") {
      if (state.instances[value]) into.add(value);
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) walk(item);
      return;
    }
    if (value !== null && typeof value === "object") {
      for (const item of Object.values(value)) walk(item);
    }
  };
  walk(event);
}

/** Whether an event carries one of these strings anywhere in it (the same structural walk as `namedInstances`). */
function namesAny(event: GameEvent, ids: ReadonlySet<string>): boolean {
  const walk = (value: unknown): boolean => {
    if (typeof value === "string") return ids.has(value);
    if (Array.isArray(value)) return value.some(walk);
    return value !== null && typeof value === "object" && Object.values(value).some(walk);
  };
  return walk(event);
}

/**
 * How many events are certain, stated over zones rather than over a list of risky event kinds.
 *
 * Every instance is classified against the **pre-probe** state, and the prefix ends at the first event that
 *  (a) names a card inside a closed deck (`zoneHidden`) — a drawn card, a dealt boost card, a searched deck, a
 *      shuffle's new order; or
 *  (b) names a card that was facedown out of a deck and is faceup once the command finishes (`faceHidden` then
 *      revealed) — a boost card left over from an earlier round being flipped, a facedown Drone turned over.
 *  (c) names a card that was in a hidden pile (`GameState.hiddenPiles`, docs/phase7-wave9.md §3.29 (a)) — a card gained
 *      from a pile or a pile turned faceup. A pile's card is a card id and never an instance, and no other event names
 *      it by that id while it is hidden, so any mention is the reveal. Needed beside `randomPrefix`: taking a pile's
 *      last cards, or all of them, draws nothing from the random stream.
 *
 *  (d) names a double-sided card whose other face no player may look at (`CardInstance.reverseHidden`,
 *      docs/phase7-wave9.md §3.54) and that has flipped once the command finishes: what its other face is, and all it
 *      then does, is not the previewing player's to know. Like (b), a mention of a card that stays as it is does not
 *      truncate (a counter placed on it that is not the last one).
 *
 * Damaging a facedown Drone does *not* truncate: naming a facedown card is not reading it, and the Drone is still
 * facedown afterwards. That distinction is why (b) asks about the post-state's `faceup` rather than treating every
 * mention of a facedown card as a reveal.
 */
function certainPrefix(before: GameState, after: GameState, events: readonly GameEvent[], deps: EngineDeps): number {
  const hidden = new Set<string>();
  const revealable = new Set<string>();
  for (const id of Object.keys(before.instances)) {
    const instanceId = id as InstanceId;
    // The top card of a deck kept faceup is one every player can read (docs/phase7-wave8.md §3.48), so the table's
    // context is passed; the card under it is as closed as ever.
    if (zoneHidden(before, instanceId, { deps })) hidden.add(id);
    else if (faceHidden(before, instanceId)) revealable.add(id);
  }
  const piled = hiddenPileCardIds(before);
  // (d) below: the cards whose other face no player may look at and that the command flips.
  const turning = new Set(
    Object.values(before.instances)
      .filter((instance) => instance.reverseHidden && after.instances[instance.instanceId]?.reverseHidden !== true)
      .map((instance) => instance.instanceId as string),
  );
  if (hidden.size === 0 && revealable.size === 0 && piled.size === 0 && turning.size === 0) return events.length;

  for (const [index, event] of events.entries()) {
    if (piled.size > 0 && namesAny(event, piled)) return index;
    // A held boost card turned over for its holder's basic power is read even when its Boost ability gives it back
    // facedown (the Ninja cards' "Otherwise, give this card to Elektra as a facedown boost card"), so it ends the
    // command facedown and (b) alone would miss it (issue #1414's review).
    if (event.type === "characterBoostCardFlipped" && revealable.has(event.instanceId)) return index;
    const named = new Set<string>();
    namedInstances(event, before, named);
    for (const id of named) {
      if (turning.has(id)) return index;
      if (hidden.has(id)) return index;
      if (revealable.has(id) && after.instances[id]?.faceup === true) return index;
    }
  }
  return events.length;
}

/**
 * How many events are certain *against randomness*.
 *
 * `state.rng` is part of `GameState`, so a probe walks the real random stream and would happily report the card a
 * "discard 1 at random" is about to take. The honest bound is found rather than guessed: re-run the same command on
 * the same state with a different seed and take the first event that differs. Anything before it did not depend on
 * the random stream; the first divergence is where it started to.
 *
 * Skipped entirely when the command consumed no randomness at all, which is nearly every command.
 */
function randomPrefix(
  before: GameState,
  after: GameState,
  events: readonly GameEvent[],
  command: Command,
  answers: PreviewAnswers,
  deps: EngineDeps,
): number {
  if (before.rng.draws === after.rng.draws && before.rng.value === after.rng.value) return events.length;
  const reseeded: GameState = { ...before, rng: { ...before.rng, value: (before.rng.value ^ 0x9e3779b9) >>> 0 } };
  const shadow = runCommand(reseeded, command, answers, deps);
  // A rejection under another seed is not something to reason from: report nothing as certain past the first event.
  if (!shadow.ok) return 0;
  const limit = Math.min(events.length, shadow.events.length);
  for (let index = 0; index < limit; index++) {
    if (JSON.stringify(events[index]) !== JSON.stringify(shadow.events[index])) return index;
  }
  return shadow.events.length === events.length ? events.length : limit;
}

/**
 * Answers to the target choices a previewed command parks, in order: the card ids picked at each ("play this, at that
 * enemy"). An answer is applied only while the command's own player is asked to choose a target that offers every id;
 * otherwise the preview stops at that choice, with the answers after it unused.
 */
export type PreviewAnswers = readonly (readonly InstanceId[])[];

interface Ran {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
  readonly states: readonly { readonly at: number; readonly state: GameState }[];
}

/** `command`, then each answer that applies, as one run: the events and the states they left, in order. */
function runCommand(state: GameState, command: Command, answers: PreviewAnswers, deps: EngineDeps) {
  // Every event's state is kept (references, never copies), so a truncated preview can read its counters at the cut.
  let result = applyCommand(state, command, deps, { recordStates: () => true });
  if (!result.ok) return { ok: false as const, error: result.error };
  let ran: Ran = { state: result.state, events: result.events, states: result.states ?? [] };
  for (const picks of answers) {
    const choice = ran.state.pendingChoice;
    if (!choice || !("playerId" in command) || choice.playerId !== command.playerId) break;
    if (choice.prompt.kind !== "chooseTarget" || choice.prompt.purpose) break;
    const offered = new Set<string>(choice.options.map((option) => option.optionId));
    if (!picks.every((id) => offered.has(id))) break;
    result = applyCommand(
      ran.state,
      { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: picks },
      deps,
      { recordStates: () => true },
    );
    if (!result.ok) break;
    const before = ran.events.length;
    ran = {
      state: result.state,
      events: [...ran.events, ...result.events],
      states: [...ran.states, ...(result.states ?? []).map((each) => ({ at: before + each.at, state: each.state }))],
    };
  }
  return { ok: true as const, ...ran };
}

/**
 * Runs `command` against `state` and reports what it would do, without changing anything.
 *
 * Cheap enough to call per candidate target and re-call on every state change: a single probe is well under a
 * millisecond, and there is deliberately no caching — a preview must always be computed against the state as it is
 * right now.
 */
export function preview(
  state: GameState,
  command: Command,
  deps: EngineDeps = DEFAULT_DEPS,
  answers: PreviewAnswers = [],
): OutcomePreview {
  const result = runCommand(state, command, answers, deps);
  if (!result.ok) {
    return {
      stop: { kind: "rejected", reason: result.error.code, message: result.error.message },
      events: [],
      counters: [],
      outcome: null,
    };
  }

  const all = result.events;
  const cut = Math.min(
    certainPrefix(state, result.state, all, deps),
    randomPrefix(state, result.state, all, command, answers, deps),
  );
  const events = cut < all.length ? all.slice(0, cut) : all;
  const truncated = cut < all.length;

  // The counters are read where the certain events end: a truncated preview's final state already holds what the
  // hidden cards did (a villainous attacker's boost icons in its target's damage, issue #1414). The state as the last
  // certain event left it is the one to read, or the state before the command when nothing is certain. This leans on
  // the engine changing a card and then emitting the event that says so: an event emitted ahead of its change would
  // only under-report here, never show a hidden card's work.
  const atCut = truncated
    ? cut === 0
      ? state
      : (result.states?.find((recorded) => recorded.at === cut - 1)?.state ?? state)
    : result.state;
  const named = new Set<string>();
  for (const event of events) namedInstances(event, result.state, named);
  const counters: PreviewCounter[] = [];
  for (const id of named) {
    const instanceId = id as InstanceId;
    // A scheme's threat always shows; any other card's only when it holds some, before or after (§3.59).
    const holdsThreat = (s: GameState): boolean =>
      categoriesOf(s, instanceId).includes("scheme") || (getInstance(s, instanceId)?.threat ?? 0) > 0;
    const showThreat = holdsThreat(state) || holdsThreat(atCut);
    counters.push({
      instanceId,
      before: snapshot(state, instanceId, deps, showThreat),
      after: snapshot(atCut, instanceId, deps, showThreat),
    });
  }

  // Order of stops: a truncated preview never reports the choice or the outcome beyond its cut, because both would be
  // things the engine only knows by having looked.
  const pending = result.state.pendingChoice;
  const stop: PreviewStop = truncated
    ? { kind: "hiddenInformation", at: all[cut]!.type }
    : pending
      ? { kind: "choice", playerId: pending.playerId, prompt: pending.prompt, soleDecider: pending.soleDecider }
      : { kind: "complete" };

  const boosted = truncated ? boostedPowerOf(state, atCut, command, all[cut]!, deps) : null;
  return {
    stop,
    events,
    counters,
    outcome: truncated ? null : result.state.outcome,
    ...(boosted ? { boostedPower: boosted } : {}),
  };
}

/**
 * The known part of a basic attack or thwart by a character whose use turns facedown boost cards faceup: the stat
 * powering the use, read at the cut (`atCut`), and the count of those cards, both public (the count is what shows on
 * the character; RRG 1.8 "Boost, Boost Icon", p. 11 keeps only the cards' faces hidden). Only when the preview stopped
 * at one of those cards (`stoppedAt` gives it to the character, or turns a held one over): stopped at anything else,
 * more than the boost is unknown and only the plain caveat stays. Null for any other command or a character with none.
 *
 * Read at the cut, the use is already announced: its stat is the one its record carries (`characterBoost` frame,
 * `stat`: ATK for a thwart against an Assault scheme or with `useAtk`, whatever `setBasicPowerStat` substituted), and
 * the modifiers already public at that point count (a "next basic power" bonus retimed to it, a bonus while this
 * attack or thwart is on the stack). An attack's additional damage against its target (`attackExtraDamageAgainst`) is
 * a damage bonus, not ATK, so it is carried apart (`extraDamage`), as `applyPlayerAttack` adds it outside the cap. A stat under a "cannot exceed" cap is capped after the icons are added, so "N + ?" would
 * not be the arithmetic: null then, and the plain caveat stays.
 */
function boostedPowerOf(
  before: GameState,
  atCut: GameState,
  command: Command,
  stoppedAt: GameEvent,
  deps: EngineDeps,
): BoostedPowerPreview | null {
  const use =
    command.type === "basicAttack"
      ? { id: command.attackerInstanceId, power: "attack" as const }
      : command.type === "basicThwart"
        ? { id: command.thwarterInstanceId, power: "thwart" as const }
        : null;
  if (!use) return null;
  const atTheBoost =
    (stoppedAt.type === "cardMoved" && stoppedAt.to.kind === "boost" && stoppedAt.to.hostInstanceId === use.id) ||
    (stoppedAt.type === "characterBoostCardFlipped" && stoppedAt.characterInstanceId === use.id);
  if (!atTheBoost) return null;
  const facedown =
    heldBoostCardsOf(before, use.id).length + (villainousFriendlyCharacter(before, deps, use.id) ? 1 : 0);
  if (facedown === 0) return null;
  const record = atCut.stack.find(
    (frame) =>
      frame.kind === "characterBoost" &&
      frame.stage === "use" &&
      frame.characterInstanceId === use.id &&
      frame.power === use.power,
  );
  if (record?.kind !== "characterBoost" || (record.stat !== "atk" && record.stat !== "thw")) return null;
  const stat = record.stat;
  if (Number.isFinite(activationStatCeiling(atCut, deps, use.id, stat))) return null;
  const base = stat === "atk" ? activationStat(atCut, use.id, "atk", deps) : characterStat(atCut, use.id, "thw", deps);
  if (base === undefined) return null;
  const extra =
    command.type === "basicAttack" ? attackExtraDamageAgainst(atCut, deps, use.id, command.targetInstanceId) : 0;
  return {
    characterInstanceId: use.id,
    power: use.power,
    stat,
    value: base,
    facedownBoostCards: facedown,
    ...(extra > 0 ? { extraDamage: extra } : {}),
  };
}
