/**
 * "This card, this game" — a per-instance trace, for the Inspect overlay (D08,
 * P14; docs/phase4-screen-gaps.md §3 "W8": "Inspect: 'This card, this game':
 * where the card has been, from the game log").
 *
 * `view/log-lines.ts`'s `LogState` is deliberately narrower than this needs: it
 * drops the bookkeeping events (a card drawn, a card discarded from hand to pay
 * a cost) that never earn a line on the shared table log, because a whole-table
 * log that announced every draw would be unreadable. A single card's own
 * history is exactly the opposite ask — "where has *this* card been" wants the
 * draw and the discard-to-pay too — so this is a second, parallel fold over the
 * same event stream, kept by `scenes/board.ts` for as long as the Board scene
 * itself lives (i.e., the whole session; overlays launch on top of it, never
 * replacing it). It reuses `logLine`'s exact wording for every event the two
 * folds share, so a card's history never disagrees with what the table log
 * already said about it.
 *
 * One entry per *command* (one call to `appendCardHistory`), not per event —
 * "played, dealt 6, defeated" is one beat at the table, so it is one line here
 * too, in the mono round tag the design prints ("2.04" — round 2, the 4th beat
 * of that round). A resumed game's history starts empty from the point of
 * resume, the same limitation `LogState` already has and for the same reason:
 * neither is reconstructed from the saved log, only accumulated forward.
 */

import {
  cardOf,
  type EngineDeps,
  type Form,
  type GameEvent,
  type GameState,
  type InstanceId,
  type PlayerId,
} from "@mc/engine";
import { beatTextWithStatus, logLine } from "./log-lines.js";
import { cardName, identityFaceName } from "./names.js";

export interface CardHistoryEntry {
  readonly round: number;
  /** 1-based within `round`, reset at `roundStarted`. */
  readonly beat: number;
  readonly events: readonly GameEvent[];
}

export interface CardHistoryLog {
  readonly entries: readonly CardHistoryEntry[];
  readonly round: number;
  readonly beat: number;
}

export const emptyCardHistoryLog = (): CardHistoryLog => ({ entries: [], round: 0, beat: 0 });

/** Appends one command's events as one entry. A no-op for an empty batch (a redraw with nothing new). */
export function appendCardHistory(log: CardHistoryLog, events: readonly GameEvent[], cap = 300): CardHistoryLog {
  if (events.length === 0) return log;
  let round = log.round;
  let beat = log.beat;
  for (const event of events) {
    if (event.type === "roundStarted") {
      round = event.round;
      beat = 0;
    }
  }
  beat += 1;
  const entries = [...log.entries, { round, beat, events }];
  return { entries: entries.length > cap ? entries.slice(entries.length - cap) : entries, round, beat };
}

/**
 * `commands` appended one at a time: entry `i` is the history after the first `i` of them, so an Undo to any of those
 * points finds what had happened by then (#1827).
 */
export function cardHistoryByCommand(
  log: CardHistoryLog,
  commands: readonly (readonly GameEvent[])[],
): readonly CardHistoryLog[] {
  const histories = [log];
  for (const events of commands) histories.push(appendCardHistory(histories.at(-1)!, events));
  return histories;
}

/**
 * Every instance id one event is "about" — broader than `log-lines.ts`'s own
 * needs (which only cares what a *visible* line says), because a card's own
 * history wants to know about it even where the table log stays silent (a
 * boost card flipped, a card drawn). Pure and exported for its own test.
 */
export function eventRefs(event: GameEvent): readonly InstanceId[] {
  switch (event.type) {
    case "cardMoved":
      if (event.to.kind === "dealtEncounter") return [event.instanceId];
      // A boost card attaching itself (Red Skull's Luger), worded by the log since issue #623.
      if (event.from.kind === "boost" && event.to.kind === "attachment") {
        return [event.instanceId, event.to.hostInstanceId];
      }
      // The moves the log words for the card itself (#1655).
      if (event.from.kind === "attachment" && event.to.kind === "attachment") {
        return [event.instanceId, event.from.hostInstanceId, event.to.hostInstanceId];
      }
      if (event.why?.kind === "putIntoPlay" || event.to.kind === "removedFromGame") return [event.instanceId];
      return [];
    case "thwartRemovedNothing":
      return [event.thwarterInstanceId, event.schemeInstanceId];
    case "retaliateIgnoredByRanged":
      return [event.attackerInstanceId, event.targetInstanceId];
    case "cardDrawn":
    case "cardDiscardedFromHand":
    case "cardExhausted":
    case "cardDiscardedFromPlay":
    case "characterDefeated":
    case "schemeDefeated":
    case "villainStageAdvanced":
    case "villainStageRevealed":
    case "villainFlipped":
    case "villainSideSet":
    case "cardFlipped":
    case "cardEnteredOnOtherFace":
    case "encounterCardRevealed":
    case "statusGiven":
    case "leavePlayBlocked":
    case "cardPutIntoPlayFacedown":
    case "hitPointsSet":
    case "revealCancelled":
      return [event.instanceId];
    case "cardReadied":
      return event.sourceInstanceId && event.sourceInstanceId !== event.instanceId
        ? [event.instanceId, event.sourceInstanceId]
        : [event.instanceId];
    case "cardPlayed":
    // The attempt's `cardPlayed` stays in the card's history, followed by why it was not played (#1235).
    case "playCostNotPaid":
      return [event.instanceId];
    case "costDamageSettled":
      return event.instanceId ? [event.instanceId] : [];
    case "damageDealt":
    case "damagePlaced":
      return event.sourceInstanceId ? [event.targetInstanceId, event.sourceInstanceId] : [event.targetInstanceId];
    case "damagePrevented":
      return event.preventerInstanceId ? [event.targetInstanceId, event.preventerInstanceId] : [event.targetInstanceId];
    case "damageHealed":
    case "healBlocked":
    case "damageCapped":
    case "damageDoubled":
    case "damageReduced":
      return [event.targetInstanceId];
    case "damageNotDealt":
      return event.sourceInstanceId ? [event.targetInstanceId, event.sourceInstanceId] : [event.targetInstanceId];
    case "threatPrevented":
      return [event.schemeInstanceId];
    case "threatPlaced":
    case "threatRemoved":
      return event.sourceInstanceId ? [event.schemeInstanceId, event.sourceInstanceId] : [event.schemeInstanceId];
    case "threatRemovalBlocked":
      return [event.schemeInstanceId];
    case "statusRemoved":
      return [event.instanceId];
    case "enemyActivated":
    case "activationSkipped":
      return [event.enemyInstanceId];
    case "activationCancelled":
      return [event.enemyInstanceId, event.byInstanceId];
    case "boostWithheld":
    case "activationBlocked":
      return [event.enemyInstanceId];
    case "consequentialDamageModified":
      return [event.instanceId];
    case "mainSchemeStageToVictoryDisplay":
      return [event.schemeInstanceId];
    case "boostCardDealt":
    case "boostCardFlipped":
      return [event.enemyInstanceId, event.instanceId];
    case "characterBoostCardFlipped":
      return [event.characterInstanceId, event.instanceId];
    case "boostCancelled":
      return [event.instanceId];
    case "boostIgnored":
    case "boostIconsMultiplied":
      return [event.enemyInstanceId, event.instanceId];
    case "boostAmplifyWithheld":
      return [event.holderInstanceId, event.instanceId];
    case "boostIconsCounted":
      return [event.cardInstanceId];
    case "defenderDeclared":
      return [event.defenderInstanceId, event.attackInstanceId];
    case "defenderLeftPlay":
      return [event.defenderInstanceId, event.enemyInstanceId, event.targetInstanceId];
    case "attackResolved":
      return event.damageTo
        ? [event.enemyInstanceId, event.targetInstanceId, event.damageTo]
        : [event.enemyInstanceId, event.targetInstanceId];
    case "schemeResolved":
      return [event.enemyInstanceId, event.schemeInstanceId];
    case "activeVillainChanged":
      return [event.from, event.to];
    case "overkillSpilled":
      return [event.fromInstanceId, event.toInstanceId];
    case "excessDamageAsThreat":
      return [event.sourceInstanceId, event.targetInstanceId, event.schemeInstanceId];
    case "uniqueEntryBlocked":
      return [event.instanceId, event.matchedInstanceId];
    case "abilityResolved":
    case "abilityUseRecorded":
    case "abilityUseReverted":
    case "putIntoPlayRefused":
      return [event.instanceId];
    case "resourcesGenerated":
    case "spentCardDoubled":
      return [event.instanceId];
    case "counterAdded":
    case "counterRemoved":
      return [event.instanceId];
    default:
      return [];
  }
}

export interface CardHistoryLine {
  readonly id: string;
  /** "2.04" — round, then a 2-digit beat within it, as the design prints it. */
  readonly roundTag: string;
  readonly round: number;
  readonly text: string;
}

/** "Drawn." / "Discarded to pay for X.": the two beats `log-lines.ts` deliberately keeps off the shared table log. */
function siblingWording(event: GameEvent, batch: readonly GameEvent[], state: GameState): string | null {
  if (event.type === "cardDrawn") return "Drawn.";
  if (event.type === "cardDiscardedFromHand") {
    // What the engine says it was discarded for (issue #1060), not a guess from the batch: an Outrider boost's random
    // discard has an `abilityResolved` beside it too, and is no payment.
    const why = event.why;
    if (why?.kind === "mulligan") return "Discarded in the mulligan.";
    if (why?.kind === "handSize") return "Discarded at the end of the phase.";
    if (why?.kind === "adjust") return "Discarded by Manual adjust.";
    if (why?.kind === "effect") {
      return why.sourceInstanceId ? `Discarded by ${cardName(state, why.sourceInstanceId)}.` : "Discarded from hand.";
    }
    if (why?.kind === "cost" && why.sourceInstanceId) {
      return `Discarded to pay for ${cardName(state, why.sourceInstanceId)}'s cost.`;
    }
    const playedFor = batch.find(
      (sibling): sibling is Extract<GameEvent, { type: "cardPlayed" }> =>
        sibling.type === "cardPlayed" && sibling.instanceId !== event.instanceId,
    );
    if (playedFor) return `Discarded to pay for ${cardName(state, playedFor.instanceId)}.`;
    const abilityFor = batch.find(
      (sibling): sibling is Extract<GameEvent, { type: "abilityResolved" }> =>
        sibling.type === "abilityResolved" && sibling.instanceId !== event.instanceId,
    );
    if (abilityFor) return `Discarded to pay for ${cardName(state, abilityFor.instanceId)}'s ability.`;
    return why ? "Discarded to pay a cost." : "Discarded from hand.";
  }
  return null;
}

/**
 * `instanceId`'s own history, oldest first (newest last) — every batch that
 * named it, each collapsed to one line (its distinct beats joined with " · ",
 * so "played, dealt 6, defeated" reads as one row, matching the design's own
 * "Played on Vibranium Thief · 6 damage · defeated.").
 */
export function cardHistoryOf(
  log: CardHistoryLog,
  instanceId: InstanceId,
  state: GameState,
  perspectiveId: PlayerId | null,
  deps: EngineDeps,
): readonly CardHistoryLine[] {
  const lines: CardHistoryLine[] = [];
  // A hero identity is named for the face it showed when the thing happened ("1 threat placed on Peter Parker"
  // while it was the alter-ego), read off the log's own form changes; the live form where it never changed.
  const identity = cardOf(state, instanceId);
  const player =
    identity?.type === "hero_identity"
      ? state.players.find((candidate) => candidate.identity.instanceId === instanceId)
      : undefined;
  let form: Form | null = null;
  if (identity?.type === "hero_identity" && player) {
    const first = log.entries
      .flatMap((entry) => entry.events)
      .find((event) => event.type === "formChanged" && event.playerId === player.playerId);
    form = first && first.type === "formChanged" ? (first.to === "hero" ? "alterEgo" : "hero") : player.identity.form;
  }
  // `state` is the present one: a card is named as it was by the events since, as in the game log (#1655).
  const events = log.entries.flatMap((entry) => entry.events);
  let start = 0;
  for (const entry of log.entries) {
    const parts: string[] = [];
    // A line reads back only within its own command (what an effect-dealt card followed), as the live log does.
    const sinceThen = entry.events.some((event) => eventRefs(event).includes(instanceId)) ? events.slice(start) : [];
    start += entry.events.length;
    for (const [at, event] of entry.events.entries()) {
      if (event.type === "formChanged" && player && event.playerId === player.playerId) form = event.to;
      if (!eventRefs(event).includes(instanceId)) continue;
      const faceNames =
        identity?.type === "hero_identity" && form
          ? new Map<InstanceId, string>([[instanceId, identityFaceName(identity, form)]])
          : undefined;
      const text =
        siblingWording(event, entry.events, state) ??
        statusWords(
          logLine(event, state, perspectiveId, deps, false, faceNames, {
            events: sinceThen,
            at,
            oneCard: true,
            commandEnd: entry.events.length,
          }),
        ) ??
        null;
      if (text && !parts.includes(text)) parts.push(text);
    }
    if (parts.length === 0) continue;
    lines.push({
      id: `hist-${entry.round}-${entry.beat}`,
      roundTag: `${entry.round}.${String(entry.beat).padStart(2, "0")}`,
      round: entry.round,
      text: parts.join(" · "),
    });
  }
  return lines;
}

/** A logged beat as words alone (this surface draws no status chips), or undefined when the event logs nothing. */
function statusWords(beat: ReturnType<typeof logLine>): string | undefined {
  return beat ? beatTextWithStatus(beat) : undefined;
}
