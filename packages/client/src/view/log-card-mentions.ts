/**
 * The card names a log line prints, found so the log can draw them as links (issue #1340): a mouse over one opens the
 * card hover popover, and a press (a click, a tap, a right-click or a hold) opens the card in Inspect.
 *
 * A line is worded by `log-lines.ts` from many builders, so rather than thread a span through each of them the names are
 * found afterwards: the cards the line's event names (its instance ids, card ids and seats), then the cards the events
 * just around it name (a boost line names the enemy from the event before it), are looked for in the finished text,
 * longest name first, as whole words. Only text the line already prints is ever linked, and a card whose face the table
 * may not see is never a candidate, so a link can't say more than the sentence does.
 */

import { cardOf, getCard, getInstance, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import type { CardFace } from "../art/art-source.js";
import { faceOf } from "./board-model.js";
import { cardName } from "./names.js";

/** A card name inside a line's text: `text.slice(start, end)` names `cardId`, shown as `face` when not its default. */
export interface LogCardMention {
  readonly start: number;
  readonly end: number;
  readonly cardId: string;
  readonly face?: CardFace;
}

interface Candidate {
  readonly name: string;
  readonly cardId: string;
  readonly face?: CardFace;
}

/** How many events before and after a line's own are looked for cards it names (a boost's enemy, an ability's source). */
const NEAR_BEFORE = 12;
const NEAR_AFTER = 3;
/** Shorter names are too likely to be an ordinary word. */
const MIN_NAME_LENGTH = 3;
/** How deep into an event's fields ids are looked for (`to: { hostInstanceId }`, a list of targets). */
const MAX_DEPTH = 3;

const isWordChar = (char: string | undefined): boolean => char !== undefined && /[\p{L}\p{N}]/u.test(char);

/** Every string an event holds, a few levels deep: its ids sit in plain fields, nested places and lists. */
function stringsOf(value: unknown, out: string[], depth = 0): void {
  if (typeof value === "string") {
    out.push(value);
    return;
  }
  if (depth >= MAX_DEPTH || value === null || typeof value !== "object") return;
  for (const inner of Array.isArray(value) ? value : Object.values(value)) stringsOf(inner, out, depth + 1);
}

/**
 * The names a card the table can see goes by in a line, each with the card and face a link to it shows. A hidden card
 * adds its card id to `hidden` instead.
 */
function candidatesOfInstance(state: GameState, id: InstanceId, out: Candidate[], hidden: Set<string>): void {
  const card = cardOf(state, id);
  if (!card) return;
  const face = faceOf(state, id);
  // A facedown card links nothing: its face is not the table's to see, whatever the line calls it.
  if (face.kind === "back") {
    hidden.add(card.id);
    return;
  }
  const withFace = face.kind === "front" ? {} : { face };
  const names = new Set([cardName(state, id), card.name]);
  for (const name of names) out.push({ name, cardId: card.id, ...withFace });
}

/**
 * The cards one event names: instances (and the identity of a seat it names), then bare card ids. A bare card id is
 * left out when the event's own instance of that card is hidden: events carry a moved card's `cardId` beside its
 * `instanceId`, and the id must not link the front of the facedown card.
 */
function candidatesOfEvent(state: GameState, event: GameEvent, out: Candidate[]): void {
  const strings: string[] = [];
  stringsOf(event, strings);
  const hidden = new Set<string>();
  const bare: string[] = [];
  for (const value of strings) {
    if (getInstance(state, value as InstanceId)) {
      candidatesOfInstance(state, value as InstanceId, out, hidden);
      continue;
    }
    const seat = state.players.find((player) => player.playerId === value);
    if (seat) {
      candidatesOfInstance(state, seat.identity.instanceId, out, hidden);
      continue;
    }
    bare.push(value);
  }
  for (const value of bare) {
    const card = hidden.has(value) ? undefined : getCard(state, value as never);
    if (card) out.push({ name: card.name, cardId: card.id });
  }
}

/**
 * The card names in `text`, the line `events[at]` was worded into, as links. `state` is the state the line was worded
 * from (after the command), so a card is named and pictured as the line names it.
 */
export function cardMentionsOf(
  text: string,
  state: GameState,
  events: readonly GameEvent[],
  at: number,
): readonly LogCardMention[] {
  const event = events[at];
  if (!event || text.length === 0) return [];
  const own: Candidate[] = [];
  candidatesOfEvent(state, event, own);
  const near: Candidate[] = [];
  for (let i = Math.max(0, at - NEAR_BEFORE); i <= Math.min(events.length - 1, at + NEAR_AFTER); i++) {
    if (i !== at) candidatesOfEvent(state, events[i]!, near);
  }
  // The line's own cards win a name two cards share; then the longest name first, so "Spider-Man (Miles Morales)"
  // is one link and not "Spider-Man" with a tail.
  const ranked = [...own.map((c) => ({ c, own: 0 })), ...near.map((c) => ({ c, own: 1 }))]
    .filter(({ c }) => c.name.length >= MIN_NAME_LENGTH)
    .sort((a, b) => b.c.name.length - a.c.name.length || a.own - b.own)
    .map(({ c }) => c);

  const taken: LogCardMention[] = [];
  const seen = new Set<string>();
  for (const candidate of ranked) {
    if (seen.has(candidate.name)) continue;
    seen.add(candidate.name);
    let from = 0;
    for (;;) {
      const start = text.indexOf(candidate.name, from);
      if (start < 0) break;
      const end = start + candidate.name.length;
      from = end;
      if (isWordChar(text[start - 1]) || isWordChar(text[end])) continue;
      if (taken.some((m) => start < m.end && end > m.start)) continue;
      taken.push({ start, end, cardId: candidate.cardId, ...(candidate.face ? { face: candidate.face } : {}) });
    }
  }
  return taken.sort((a, b) => a.start - b.start);
}
