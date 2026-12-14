/**
 * The Inspect sheet's side toggle, for a card with more than one printed face to read:
 *
 * - a main scheme's "Show A side" / "Show B side" (issue #295): a scheme in play shows its B side, and a player who
 *   wants to read what the A side did (its Setup, the text they missed) flips the sheet over;
 * - a hero identity's Hero, Alter-Ego and extra hero forms (issue #532): the hero picker opens an identity on its hero
 *   side, and a player who does not own the pack reads the other sides before picking it;
 * - every other double-sided card (issue #1493): a card with a `flipSide` (Criminal Enterprise, the Hydra Campaign
 *   upgrades, Phoenix Force), a card whose other face is a card of its own (`otherFaceId`: Chief Tactical Officer and
 *   Tactical Officer's Aid, the Mad Titan's Shadow side schemes that flip into an ally), a villain printed on two or
 *   three sides (Norman Osborn / Green Goblin), and a separated identity's support or upgrade side (SP//dr). A card's
 *   other face is printed card data any player may read, except where a card says otherwise (MC55 p. 7, the Hypnotic
 *   Gaze's Trance side): the engine's reading in `otherFaceVisible`, which the sheet asks before offering the toggle.
 *
 * Pure decisions only: whether the sheet offers the toggle, which face it then shows and which side the button names. The
 * scene keeps one counter (how many presses since it opened) and asks here; nothing about a card's rules is decided.
 */

import type { AnyCard, HeroIdentityCard, VillainCard } from "@mc/content";
import { separatedSideOf } from "@mc/engine";
import type { CardFace } from "../art/art-source.js";
import { heroFaceNameAt } from "./hero-names.js";
import { t } from "../i18n/translate.js";

export interface CardSideToggle {
  /** The face the sheet draws now: the face it opened on, or another side after `step` presses. */
  readonly face: CardFace;
  /**
   * The card `face` is a face of, when it is not the subject itself: the other face of a double-sided card printed as a
   * card of its own (`otherFaceId`), or the identity a separated identity's support or upgrade side is the back of.
   */
  readonly cardId?: string;
  /** What the button says: the side a press switches to. The sheet words it once, in the card language. */
  readonly says: SideLabel;
}

/** A side toggle with its button's words, as the sheet shows it. */
export interface WordedSideToggle extends CardSideToggle {
  readonly label: string;
}

/**
 * What the button names: a scheme side's letter, "other side" (two faces with one name), an identity's Hero or
 * Alter-Ego, or a face by its printed name (`card` and `face` name the face, to read its name in another language).
 */
export type SideLabel =
  | { readonly kind: "letter"; readonly letter: string }
  | { readonly kind: "other" }
  | { readonly kind: "hero" }
  | { readonly kind: "alterEgo" }
  | { readonly kind: "name"; readonly name: string; readonly cardId: string; readonly face: CardFace };

/**
 * The button's words for `says` in the card language. `name` is the face's name as the sheet shows it (the card
 * language's, where the caller has it); a hero form keeps the qualifier `heroFaceNameAt` gave it.
 */
export function sideLabelText(says: SideLabel, name: string = says.kind === "name" ? says.name : ""): string {
  switch (says.kind) {
    case "letter":
      return t("inspect.side.letter", { letter: says.letter });
    case "other":
      return t("inspect.side.other");
    case "hero":
      return t("inspect.side.hero");
    case "alterEgo":
      return t("inspect.side.alterEgo");
    case "name":
      return t("inspect.side.named", { name });
  }
}

const toggle = (face: CardFace, says: SideLabel, cardId?: string): CardSideToggle => ({
  face,
  ...(cardId !== undefined ? { cardId } : {}),
  says,
});

/** Finds a card by id: the other face of a card printed as a card of its own. */
export type CardLookup = (id: string) => AnyCard | undefined;

const noLookup: CardLookup = () => undefined;

/**
 * The toggle for a sheet whose subject is `card` opened on `face`, `step` presses later, or null when none is offered.
 * A main scheme stage steps between its A and B sides, except a stage whose other face is a separate card
 * (`otherFaceId`, a stage that flips to an environment), which has no A/B scans of its own. A hero identity steps
 * through Hero, Alter-Ego and each of its `additionalHeroForms`, in that order, starting from the face it opened on. A
 * villain steps through its sides at the stage it opened on; any other double-sided card steps between its two faces,
 * finding a face printed as a card of its own with `lookup`. A facedown card offers nothing: its face is not shown.
 */
export function cardSideToggle(
  card: AnyCard | undefined,
  face: CardFace,
  step: number,
  lookup: CardLookup = noLookup,
): CardSideToggle | null {
  if (!card || face.kind === "back") return null;
  if (card.type === "hero_identity") return identityToggle(card, face, step);
  if (card.type === "main_scheme") {
    if (face.kind !== "mainSchemeStage") return null;
    const stage = card.stages[face.stageIndex] ?? card.stages[0];
    if (!stage || stage.otherFaceId !== undefined) return null;
    const showing = step % 2 === 1 ? (face.side === "A" ? "B" : "A") : face.side;
    return toggle(
      { kind: "mainSchemeStage", stageIndex: face.stageIndex, side: showing },
      { kind: "letter", letter: showing === "B" ? "A" : "B" },
    );
  }
  if (card.type === "villain") return villainToggle(card, face, step);
  if ("flipSide" in card && card.flipSide) return flipSideToggle(card, card.flipSide.name, face, step);
  return otherCardToggle(card, face, step, lookup);
}

/** A villain printed on more than one side: its sides in order, from the one it opened on, at the same stage. */
function villainToggle(card: VillainCard, face: CardFace, step: number): CardSideToggle | null {
  if (card.sides.length < 2 || face.kind !== "villainStage") return null;
  const at = (offset: number): number => (face.sideIndex + offset) % card.sides.length;
  const next = card.sides[at(step + 1)]!;
  // Norman Osborn / Green Goblin name their sides; sides that share a name are told apart by their letter.
  const shared = card.sides.filter((side) => side.name === next.name).length > 1;
  const nextFace: CardFace = { kind: "villainStage", sideIndex: at(step + 1), stageIndex: face.stageIndex };
  return toggle(
    { kind: "villainStage", sideIndex: at(step), stageIndex: face.stageIndex },
    shared ? { kind: "letter", letter: next.side } : { kind: "name", name: next.name, cardId: card.id, face: nextFace },
  );
}

/** A card with a `flipSide`: its front and that face, from the one it opened on. */
function flipSideToggle(card: AnyCard, flipName: string, face: CardFace, step: number): CardSideToggle | null {
  if (face.kind !== "front" && face.kind !== "flipSide") return null;
  const flipped = face.kind === "flipSide" ? step % 2 === 0 : step % 2 === 1;
  const front: CardFace = { kind: "front" };
  const back: CardFace = { kind: "flipSide" };
  const says: SideLabel =
    card.name === flipName
      ? { kind: "other" }
      : { kind: "name", name: flipped ? card.name : flipName, cardId: card.id, face: flipped ? front : back };
  return toggle(flipped ? back : front, says);
}

/**
 * A card whose other face is a card of its own (`otherFaceId`), or a separated identity's support or upgrade side,
 * whose other face is a face of the identity. A main scheme or villain on the other face is left to that card's own
 * sheet: a stage the players have not reached is not shown from an environment's back (a game played blind masks it).
 */
function otherCardToggle(card: AnyCard, face: CardFace, step: number, lookup: CardLookup): CardSideToggle | null {
  if (face.kind !== "front") return null;
  const other = otherFaceOf(card, lookup);
  if (!other) return null;
  const flipped = step % 2 === 1;
  const says: SideLabel =
    other.name === card.name
      ? { kind: "other" }
      : flipped
        ? { kind: "name", name: card.name, cardId: card.id, face }
        : { kind: "name", name: other.name, cardId: other.card.id, face: other.face };
  return flipped ? toggle(other.face, says, other.card.id) : toggle(face, says);
}

function otherFaceOf(
  card: AnyCard,
  lookup: CardLookup,
): { readonly card: AnyCard; readonly face: CardFace; readonly name: string } | null {
  if (card.otherFaceId !== undefined) {
    const other = lookup(card.otherFaceId as string);
    if (!other || other.type === "main_scheme" || other.type === "villain" || other.type === "hero_identity")
      return null;
    return { card: other, face: { kind: "front" }, name: other.name };
  }
  const separated = separatedSideOf(card.id);
  const identity = separated ? lookup(separated.identityId as string) : undefined;
  if (!separated || identity?.type !== "hero_identity" || !identity.separatedIdentity) return null;
  // The SP//dr Suit's support side is the back of its hero side; Peni Parker's upgrade side is the back of her alter-ego.
  return separated.side === "heroCardOtherSide"
    ? { card: identity, face: { kind: "hero" }, name: heroFaceNameAt(identity, 0) ?? identity.name }
    : { card: identity, face: { kind: "alterEgo" }, name: identity.alterEgo.faceName };
}

/**
 * In a game: the card and face to read as printed, when the toggle shows a side the card is not on. The live sheet's
 * stats, traits, keywords, timing and usable abilities all belong to the side in play, so another side is read from
 * the card alone (`cardInspectModel`), as a picker reads it. Null on the live side, after the toggle wraps back to it,
 * with no toggle, and for a main scheme (its other side keeps the live sheet, with that face's text).
 */
export function printedSideOf(
  card: AnyCard | undefined,
  liveFace: CardFace,
  toggle: CardSideToggle | null,
  lookup: CardLookup,
): { readonly card: AnyCard; readonly face: CardFace } | null {
  if (!card || !toggle) return null;
  if (toggle.cardId !== undefined) {
    const other = lookup(toggle.cardId);
    return other ? { card: other, face: toggle.face } : null;
  }
  if (card.type === "main_scheme") return null;
  if (card.type === "hero_identity")
    return heroFormIndexOf(toggle.face) === heroFormIndexOf(liveFace) ? null : { card, face: toggle.face };
  return sameFace(toggle.face, liveFace) ? null : { card, face: toggle.face };
}

/** Whether two faces are the same side (a villain's side at its stage, a flip side, the front). */
function sameFace(a: CardFace, b: CardFace): boolean {
  if (a.kind === "villainStage" && b.kind === "villainStage")
    return a.sideIndex === b.sideIndex && a.stageIndex === b.stageIndex;
  return a.kind === b.kind;
}

/** Every face of an identity, in the order the toggle steps through them. */
export function identityFaces(card: HeroIdentityCard): readonly CardFace[] {
  return [
    { kind: "hero" },
    { kind: "alterEgo" },
    ...(card.additionalHeroForms ?? []).map((_, i): CardFace => ({ kind: "heroForm", index: i + 1 })),
  ];
}

function identityToggle(card: HeroIdentityCard, face: CardFace, step: number): CardSideToggle {
  const faces = identityFaces(card);
  const start = Math.max(
    0,
    faces.findIndex((f) => heroFormIndexOf(f) === heroFormIndexOf(face)),
  );
  // The hero and alter-ego faces keep the printing the sheet opened on (#1186; a paired printing prints both): the extra
  // forms are the main record's.
  const printing = face.kind === "hero" || face.kind === "alterEgo" ? face.printing : undefined;
  const at = (offset: number): CardFace => {
    const next = faces[(start + offset) % faces.length]!;
    return printing && (next.kind === "hero" || next.kind === "alterEgo") ? { kind: next.kind, printing } : next;
  };
  return toggle(at(step), identitySideLabel(card, at(step + 1)));
}

/**
 * Which hero face `face` names, by `heroFaceNameAt`'s index (`hero` is 0, `{ kind: "heroForm", index: 0 }` is the hero
 * face too, as in `art-source.ts`), -1 for the alter-ego, and -2 for a face no identity has (the toggle then starts on
 * the hero side).
 */
function heroFormIndexOf(face: CardFace): number {
  if (face.kind === "hero") return 0;
  if (face.kind === "heroForm") return face.index;
  return face.kind === "alterEgo" ? -1 : -2;
}

/**
 * What the button calls a side: "Alter-Ego", and "Hero" on a two-sided identity. An identity with extra hero forms
 * names each hero face instead ("Tiny Ant-Man", "Giant Ant-Man"), since "Hero" alone would not say which.
 */
function identitySideLabel(card: HeroIdentityCard, face: CardFace): SideLabel {
  const index = heroFormIndexOf(face);
  if (index === -1) return { kind: "alterEgo" };
  const name = card.additionalHeroForms?.length ? heroFaceNameAt(card, index) : null;
  return name ? { kind: "name", name, cardId: card.id, face } : { kind: "hero" };
}
