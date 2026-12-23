/**
 * Which card and face an instance showed when a log line's event happened. The log is written from the state after a
 * whole command, where an identity has already changed form and a main scheme has already advanced: the 7 damage Silver
 * Surfer dealt read "from Norrin Radd", and the last threat off The Missing Milano as threat off Lost in the Museum
 * (issue #1655, after #1006 section 1.2). The line's words (`log-lines.ts`) and its links (`log-card-mentions.ts`) both
 * read the face here, so a name and the card it opens can't disagree.
 */
import type { AnyCard } from "@mc/content";
import { cardOf, getCard, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import type { CardFace } from "../art/art-source.js";
import { faceOf } from "./board-model.js";
import { heroFaceNameAt } from "./hero-names.js";
import { otherFaceVisible } from "./hidden-reverse.js";
import { faceVisible } from "./visibility.js";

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

export function faceChangesAfter(events: readonly GameEvent[], at: number): readonly GameEvent[] {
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
 * The card and face an instance showed when the line happened, from its face now and the events after the line in the
 * same command: an attack that defeats a villain stage and reveals the next one is worded after the advance, but its
 * line names the stage that was attacked. Each later change is undone from the first one, which says what came before
 * it. Null when the earlier face can't be told, so the name stays plain.
 */
export function faceAtLine(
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
        if ((event.schemeInstanceId ?? state.mainScheme.instanceId) !== id || stageDone) break;
        if (face.kind !== "mainSchemeStage") return null;
        stageDone = true;
        // It leaves from its B side. An advance can name its stage and skip some (Kang's stage 3): the event says so.
        face = { ...face, stageIndex: event.fromStageIndex ?? event.stageIndex - 1, side: "B" };
        break;
      case "mainSchemeFlippedToOtherFace":
        if (event.instanceId !== id || stageDone) break;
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
 * The name of the face `id` showed at `events[at]` (an identity's form, a main scheme's stage, a villain's or another
 * double-sided card's side), or null when nothing in the command changed it since: its name now is its name then.
 */
export function faceNameThen(
  state: GameState,
  id: InstanceId,
  events: readonly GameEvent[],
  at: number,
): { readonly cardId: string; readonly name: string } | null {
  const card = cardOf(state, id);
  if (!card || !faceVisible(state, id)) return null;
  const later = faceChangesAfter(events, at);
  if (later.length === 0) return null;
  const now = faceOf(state, id);
  const then = faceAtLine(state, id, card, now, later);
  if (!then || (then.card === card && then.face === now)) return null;
  // A card that turned into another card (Secure the Landing Pad into Cosmo) was that card, by its own printed name.
  const name = faceName(then.card, then.face) ?? (then.card === card ? null : then.card.name);
  return name === null ? null : { cardId: then.card.id, name };
}

/** The name printed on a face; null for one that has none to show (a facedown card). */
export function faceName(card: AnyCard, face: CardFace): string | null {
  if (card.type === "hero_identity") {
    if (face.kind === "alterEgo") return card.alterEgo.faceName;
    if (face.kind === "hero") return heroFaceNameAt(card, 0);
    return face.kind === "heroForm" ? heroFaceNameAt(card, face.index) : null;
  }
  if (card.type === "villain") {
    return face.kind === "villainStage" ? (card.sides[face.sideIndex]?.name ?? card.name) : null;
  }
  if (face.kind === "front") return card.name;
  if (face.kind === "flipSide") return "flipSide" in card ? (card.flipSide?.name ?? null) : null;
  if (card.type !== "main_scheme" || face.kind !== "mainSchemeStage") return null;
  // The first stage prints the card's own name, so the data gives it none.
  const stage = card.stages[face.stageIndex];
  return stage ? (stage.name ?? card.name) : null;
}
