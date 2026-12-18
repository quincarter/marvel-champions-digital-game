/**
 * The card names a log line prints, found so the log can draw them as links (issue #1340): a mouse over one opens the
 * card hover popover, and a press (a click, a tap, a right-click or a hold) opens the card in Inspect.
 *
 * A line is worded by `log-lines.ts` from many builders, so rather than thread a span through each of them the names are
 * found afterwards: the cards the line's event names (its instance ids, card ids and seats), then the cards the events
 * just around it name (a boost line names the enemy from the event before it), are looked for in the finished text,
 * longest name first, as whole words. Only text the line already prints is ever linked, a card hidden now counts only
 * by its printed name and only if it has no other face, and a name two cards could answer to stays plain, so a link
 * can't say more than the sentence does or open the wrong card.
 */

import type { AnyCard, HeroIdentityCard } from "@mc/content";
import { cardOf, getCard, getInstance, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { artLanguageNow, type CardFace } from "../art/art-source.js";
import { localizedNameOf } from "./card-names.js";
import { faceOf } from "./board-model.js";
import { otherFaceVisible } from "./hidden-reverse.js";
import { heroFaceNameAt } from "./hero-names.js";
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
  /** The card's face is hidden now (sent back into a deck later in the same command); only its printed name counts. */
  readonly hiddenNow?: true;
  /** The face is the one the card shows now: of two faces answering to one name (Ant-Man's Tiny and Giant), this one. */
  readonly current?: true;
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
 * A card with one face only: naming it gives nothing else away. A villain, a main scheme, an identity or a card with a
 * `flipSide` has another face Inspect could turn to.
 */
function singleFaced(card: AnyCard): boolean {
  return (
    card.type !== "hero_identity" && card.type !== "villain" && card.type !== "main_scheme" && !("flipSide" in card)
  );
}

/** An identity's names, each with its own face: a line written before a flip names the face that was up then. */
function identityCandidates(card: HeroIdentityCard, now: CardFace, out: Candidate[]): void {
  const printing = now.kind === "hero" || now.kind === "alterEgo" ? now.printing : undefined;
  const withPrinting = printing ? { printing } : {};
  const at = out.length;
  const hero: CardFace = { kind: "hero", ...withPrinting };
  out.push({ name: heroFaceNameAt(card, 0) ?? card.hero.faceName, cardId: card.id, face: hero });
  out.push({ name: card.hero.faceName, cardId: card.id, face: hero });
  out.push({ name: card.alterEgo.faceName, cardId: card.id, face: { kind: "alterEgo", ...withPrinting } });
  (card.additionalHeroForms ?? []).forEach((form, i) => {
    const face: CardFace = { kind: "heroForm", index: i + 1 };
    const qualified = heroFaceNameAt(card, i + 1);
    if (qualified) out.push({ name: qualified, cardId: card.id, face });
    out.push({ name: form.faceName, cardId: card.id, face });
  });
  const nowIndex = now.kind === "heroForm" ? now.index : -1;
  for (let i = at; i < out.length; i++) {
    const face = out[i]!.face;
    const same =
      face?.kind === now.kind && (face.kind !== "heroForm" || (face as { index: number }).index === nowIndex);
    if (same) out[i] = { ...out[i]!, current: true };
  }
}

/**
 * The card and face an instance showed when the line happened, from its face now and the events after the line in the
 * same command: an attack that defeats a villain stage and reveals the next one is worded after the advance, but its
 * line names the stage that was attacked. Each later change is undone from the first one, which says what came before
 * it. Null when the earlier face can't be told (a main scheme that advanced), so the name stays plain.
 */
function faceAtLine(
  state: GameState,
  id: InstanceId,
  card: AnyCard,
  now: CardFace,
  later: readonly GameEvent[],
): { card: AnyCard; face: CardFace } | null {
  let face = now;
  let stageDone = false;
  let sideDone = false;
  let flipDone = false;
  let formDone = false;
  // Only the types in `FACE_CHANGES` ever reach this loop: keep the two in step.
  const seat = state.players.find((player) => player.identity.instanceId === id);
  for (const event of later) {
    switch (event.type) {
      case "cardFlippedToOtherFace":
        if (event.instanceId !== id) break;
        {
          const before = getCard(state, event.from);
          if (!before) return null;
          return { card: before, face: { kind: "front" } };
        }
      case "villainStageAdvanced":
      case "villainStageRevealed":
        // Both move the villain on exactly one stage (`stageIndex` is the new one).
        if (event.instanceId !== id || stageDone || face.kind !== "villainStage") break;
        stageDone = true;
        face = { ...face, stageIndex: event.stageIndex - 1 };
        if (face.stageIndex < 0) return null;
        break;
      case "villainFlipped":
        if (event.instanceId !== id || sideDone || face.kind !== "villainStage" || card.type !== "villain") break;
        sideDone = true;
        face = {
          ...face,
          sideIndex: Math.max(
            0,
            card.sides.findIndex((side) => side.side === event.from),
          ),
        };
        break;
      case "cardFlipped":
        if (event.instanceId !== id || flipDone || (face.kind !== "front" && face.kind !== "flipSide")) break;
        flipDone = true;
        // The reverse it turned from shows only if the table may see it (a stand-in's reverse stays hidden).
        face = event.flipped || !otherFaceVisible(state, id) ? { kind: "front" } : { kind: "flipSide" };
        break;
      case "mainSchemeAdvanced":
        // An advance can name its stage and skip a group of alternatives (Kang's stage 3), and the event doesn't say
        // the stage it left: a stage the table never saw must not be guessed, so the name stays plain.
        if ((event.schemeInstanceId ?? state.mainScheme.instanceId) === id) return null;
        break;
      case "mainSchemeFlippedToOtherFace":
        if (event.instanceId !== id) break;
        {
          const before = getCard(state, event.from);
          if (!before) return null;
          return { card: before, face: { kind: "mainSchemeStage", stageIndex: event.stageIndex, side: "B" } };
        }
      case "formChanged": {
        if (!seat || event.playerId !== seat.playerId || formDone) break;
        formDone = true;
        const printing = face.kind === "hero" || face.kind === "alterEgo" ? face.printing : undefined;
        const withPrinting = printing ? { printing } : {};
        // `fromHeroFormIndex` names the face before for an identity with more than one hero face (null: its alter
        // ego); without it the only other face is the other form.
        const from = event.fromHeroFormIndex !== undefined ? event.fromHeroFormIndex : event.to === "hero" ? null : 0;
        face =
          from === null
            ? { kind: "alterEgo", ...withPrinting }
            : from > 0
              ? { kind: "heroForm", index: from }
              : { kind: "hero", ...withPrinting };
        break;
      }
      default:
        break;
    }
  }
  return { card, face };
}

/**
 * The names a card goes by in a line, each with the card and face a link to it shows. A card whose face the table may
 * not see now still counts by its printed name if it has no other face: the line printed that name because the card
 * was public when it happened (a boost card turned faceup, then shuffled back into the deck in the same command).
 */
function candidatesOfInstance(
  state: GameState,
  id: InstanceId,
  later: readonly GameEvent[],
  out: Candidate[],
  hidden: Set<string>,
): void {
  const card = cardOf(state, id);
  if (!card) return;
  const now = faceOf(state, id);
  if (now.kind === "back") {
    hidden.add(card.id);
    if (singleFaced(card)) out.push({ name: card.name, cardId: card.id, hiddenNow: true });
    return;
  }
  const then = faceAtLine(state, id, card, now, later);
  if (!then) {
    // The face the line meant can't be told: the card's own id must not open another face either.
    hidden.add(card.id);
    return;
  }
  if (then.card.type === "hero_identity") {
    identityCandidates(then.card, then.face, out);
    return;
  }
  const face = then.face;
  const current = face.kind === "front" ? { current: true as const } : { face, current: true as const };
  // A face changed since the line is named by its printed title; the name shown now is the new face's.
  if (then.card === card && face === now) out.push({ name: cardName(state, id), cardId: card.id, ...current });
  else if (then.card !== card) hidden.add(card.id);
  // The printed title is the front's, so a flipped card's front name links its front.
  out.push({ name: then.card.name, cardId: then.card.id, ...(face.kind === "flipSide" ? {} : current) });
}

/**
 * The cards one event names: instances (and the identity of a seat it names), then bare card ids. A bare card id of a
 * card with another face is left out: it says no face, and beside a facedown instance it must not open its other one.
 */
function candidatesOfEvent(state: GameState, event: GameEvent, later: readonly GameEvent[], out: Candidate[]): void {
  const strings: string[] = [];
  stringsOf(event, strings);
  const hidden = new Set<string>();
  const bare: string[] = [];
  for (const value of strings) {
    if (getInstance(state, value as InstanceId)) {
      candidatesOfInstance(state, value as InstanceId, later, out, hidden);
      continue;
    }
    const seat = state.players.find((player) => player.playerId === value);
    if (seat) {
      candidatesOfInstance(state, seat.identity.instanceId, later, out, hidden);
      continue;
    }
    bare.push(value);
  }
  for (const value of bare) {
    const card = getCard(state, value as never);
    // A bare id says no face: a card with more than one (a villain's stages, a scheme's, a flip side) is linked only
    // through an instance that says which (a replaced villain's old card stays plain).
    if (!card || !singleFaced(card)) continue;
    if (hidden.has(card.id)) out.push({ name: card.name, cardId: card.id, hiddenNow: true });
    else out.push({ name: card.name, cardId: card.id });
  }
}

/**
 * Which card a name links, or null to leave it plain. The line's own event is asked first, then the events around it;
 * within each, a card the table sees now comes before one only its printed name stands for. Two different cards in the
 * same tier answering to one name are ambiguous, and the name stays plain rather than open the wrong one. One card
 * answering several ways (its instance and its bare id, two faces sharing a name) is not: the face it shows now wins,
 * then any named face, then the bare card.
 */
function pick(name: string, own: readonly Candidate[], near: readonly Candidate[]): Candidate | null {
  const tiers = [own, near].flatMap((list) => [
    list.filter((c) => c.name === name && !c.hiddenNow),
    list.filter((c) => c.name === name && c.hiddenNow),
  ]);
  const tier = tiers.find((list) => list.length > 0);
  if (!tier) return null;
  if (new Set(tier.map((c) => c.cardId)).size > 1) return null;
  return tier.find((c) => c.current) ?? tier.find((c) => c.face) ?? tier[0]!;
}

/**
 * A line worded in another language prints a card's name in that language (`log-lines.ts`'s `localName`, #1560): each
 * candidate going by its printed English name also answers to the translated one.
 */
function withLocalNames(state: GameState, list: Candidate[]): void {
  const lang = artLanguageNow();
  if (lang === "en") return;
  for (const candidate of [...list]) {
    if (getCard(state, candidate.cardId as never)?.name !== candidate.name) continue;
    const local = localizedNameOf(candidate.cardId, lang);
    if (local && local !== candidate.name) list.push({ ...candidate, name: local });
  }
}

/** The event types `faceAtLine` undoes: a case added to its switch must be added here too, or it never sees one. */
const FACE_CHANGES: ReadonlySet<GameEvent["type"]> = new Set<GameEvent["type"]>([
  "cardFlippedToOtherFace",
  "villainStageAdvanced",
  "villainStageRevealed",
  "villainFlipped",
  "cardFlipped",
  "mainSchemeAdvanced",
  "mainSchemeFlippedToOtherFace",
  "formChanged",
]);

/**
 * Where each list's face changes sit, found once per list: a resumed game words its whole history from one list, line
 * by line, and each line looks only at the few changes after it rather than at every event left.
 */
const faceChangeIndexes = new WeakMap<readonly GameEvent[], readonly number[]>();

function faceChangesAfter(events: readonly GameEvent[], at: number): readonly GameEvent[] {
  let indexes = faceChangeIndexes.get(events);
  if (!indexes) {
    const found: number[] = [];
    events.forEach((event, i) => {
      if (FACE_CHANGES.has(event.type)) found.push(i);
    });
    indexes = found;
    faceChangeIndexes.set(events, indexes);
  }
  // The first change after `at`, by binary search.
  let lo = 0;
  let hi = indexes.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (indexes[mid]! <= at) lo = mid + 1;
    else hi = mid;
  }
  return indexes.slice(lo).map((i) => events[i]!);
}

/**
 * The card names in `text`, the line `events[at]` was worded into, as links. `state` is the state after the command and
 * `events` the command's events, so a card that changed face after the line is pictured as it was then.
 */
export function cardMentionsOf(
  text: string,
  state: GameState,
  events: readonly GameEvent[],
  at: number,
): readonly LogCardMention[] {
  const event = events[at];
  if (!event || text.length === 0) return [];
  // Faces are read as they were when the line happened: the face changes after it undo any change since.
  const later = faceChangesAfter(events, at);
  const own: Candidate[] = [];
  candidatesOfEvent(state, event, later, own);
  const near: Candidate[] = [];
  for (let i = Math.max(0, at - NEAR_BEFORE); i <= Math.min(events.length - 1, at + NEAR_AFTER); i++) {
    if (i !== at) candidatesOfEvent(state, events[i]!, later, near);
  }
  withLocalNames(state, own);
  withLocalNames(state, near);
  // A card hidden now counts only for its own line: one dealt facedown nearby and never shown must not link a title
  // a neighbouring line happens to print.
  const nearShown = near.filter((c) => !c.hiddenNow);
  // The longest name first, so "Spider-Man (Miles Morales)" is one link and not "Spider-Man" with a tail.
  const names = [...new Set([...own, ...nearShown].map((c) => c.name))]
    .filter((name) => name.length >= MIN_NAME_LENGTH)
    .sort((a, b) => b.length - a.length);

  const taken: LogCardMention[] = [];
  for (const name of names) {
    let from = 0;
    let chosen: Candidate | null | undefined;
    for (;;) {
      const start = text.indexOf(name, from);
      if (start < 0) break;
      const end = start + name.length;
      from = end;
      if (isWordChar(text[start - 1]) || isWordChar(text[end])) continue;
      if (taken.some((m) => start < m.end && end > m.start)) continue;
      if (chosen === undefined) chosen = pick(name, own, nearShown);
      if (!chosen) break;
      taken.push({ start, end, cardId: chosen.cardId, ...(chosen.face ? { face: chosen.face } : {}) });
    }
  }
  return taken.sort((a, b) => a.start - b.start);
}
