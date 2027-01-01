/**
 * What Inspect is looking at, and the engine's answers about it: the view model for a card in a game, for a card from the
 * content alone (the Title screen's pickers), or for a scenario's printed rules card; the side toggle; and which card
 * "Your play" is about. Nothing here draws: the scene asks and the page model words the answer.
 */
import { cardOf, frontHiddenInPlay, getInstance, otherFaceVisible, type GameState, type InstanceId } from "@mc/engine";
import type { CardId } from "@mc/content";
import type { AnyCard } from "@mc/content";
import type { CardFace } from "../../art/art-source.js";
import { hoverCardOf } from "../../content/hover-card.js";
import { currentCardsById } from "../../content/pool.js";
import { gameDeps } from "../../content/game-deps.js";
import { appSession } from "../../session.js";
import { emptyCardHistoryLog, type CardHistoryLog } from "../../view/card-history.js";
import { blindRevealOf } from "../../view/civil-war-blind.js";
import { faceOf } from "../../view/board-model.js";
import {
  cardSideToggle,
  printedSideOf,
  sideLabelText,
  type CardSideToggle,
  type WordedSideToggle,
} from "../../view/card-side-toggle.js";
import { artLanguageNow } from "../../art/art-source.js";
import {
  cardInspectModel,
  inspectModel,
  inspectViewOf,
  referenceInspectModel,
  type InspectModel,
  type InspectPayment,
} from "../../view/inspect-model.js";
import { paymentShortBy, sourceCardsOf, type PaymentView } from "../../view/payment-model.js";
import { tableGame } from "../../view/table-game.js";
import { handVisibleHere } from "../hand-privacy-here.js";
import type { ViewOf } from "./opening.js";
import type { ArtSource } from "../../art/art-source.js";
import { settledActions } from "../../view/pending-targets.js";

/**
 * Whether the sheet is about the game on the table. A picker's card is not: the store keeps the last game after it
 * ends.
 */
export const readsGame = (subject: Subject): boolean => !subject.card || subject.card.fromGame === true;

const installedCardOf = (id: string): AnyCard | undefined => currentCardsById().get(id) ?? hoverCardOf(id);

/** How `subject`'s sheet looks a card up: in the game's own pool first, or in what is installed now. */
export const lookupOf = (subject: Subject): ((id: string) => AnyCard | undefined) =>
  readsGame(subject) ? hoverCardOf : installedCardOf;

/**
 * A printed card's subject, marked as the game's (`fromGame`) when the sheet opens over the running table, whoever
 * opened it: the game's protections (a hidden reverse, a blind game's unreached stages) then reach it.
 */
export function printedCardOf(card: NonNullable<Subject["card"]>, overGame: boolean): NonNullable<Subject["card"]> {
  return overGame && !card.fromGame ? { ...card, fromGame: true } : card;
}

/** What the scene was opened on, and how far its side toggle has been pressed. */
export interface Subject {
  readonly instanceId: InstanceId | null;
  readonly card: { readonly cardId: CardId; readonly face: CardFace; readonly fromGame?: true } | undefined;
  readonly reference: { readonly title: string; readonly text: string; readonly art: ArtSource | null } | undefined;
  readonly sideStep: number;
}

/** The slice of the Board scene the model reads: the open payment and the accumulated card history. */
export interface BoardReads {
  readonly looseCards: boolean;
  paymentView(): PaymentView | null;
  cardHistory(): CardHistoryLog;
}

/**
 * The side toggle for this subject (a main scheme stage, a hero identity, any other double-sided card), or null when it
 * has none. In a game, never for a card whose other side no player may look at yet (`otherFaceVisible`, the Hypnotic
 * Gaze's Trance side): the sealed state names such a card by a stand-in, whose other side is not the card's.
 */
export function sideToggleOf(subject: Subject): WordedSideToggle | null {
  const toggle = rawSideToggleOf(subject);
  return toggle && { ...toggle, label: sideLabelOf(toggle, subject) };
}

function rawSideToggleOf(subject: Subject): CardSideToggle | null {
  if (subject.reference) return null;
  const game = tableGame(appSession().store.state.game);
  if (subject.card) {
    const card = lookupOf(subject)(subject.card.cardId as string);
    // Opened by the game (its log, a search, a choice): a look-alike of a card whose reverse is hidden offers no back.
    // The store keeps the last game after it ends, so a picker's sheet (no `fromGame`) never asks it.
    if (subject.card.fromGame && game && card && frontHiddenInPlay(game, card)) return null;
    return cardSideToggle(card, subject.card.face, subject.sideStep, lookupOf(subject));
  }
  if (!game || !subject.instanceId || !otherFaceVisible(game, subject.instanceId)) return null;
  return cardSideToggle(
    cardOf(game, subject.instanceId),
    shownFaceOf(game, subject.instanceId),
    subject.sideStep,
    poolOf(game),
  );
}

/**
 * The button's words in the card language: a face named by its printed name reads that name in the language too, as
 * the sheet's own title does. A hero form keeps the English name its qualifier was built on ("Giant Ant-Man"), since
 * the card language's name alone would not tell the forms apart.
 */
function sideLabelOf(toggle: CardSideToggle, subject: Subject): string {
  const says = toggle.says;
  if (says.kind !== "name" || artLanguageNow() === "en") return sideLabelText(says);
  const game = subject.card ? null : tableGame(appSession().store.state.game);
  const card = (game ? poolOf(game) : lookupOf(subject))(says.cardId);
  if (!card || card.type === "hero_identity") return sideLabelText(says);
  return sideLabelText(says, cardInspectModel(card, says.face).name);
}

/** A side a chip names: the card's back, a villain's side by its place in `sides`, or (undefined) its front. */
export type NamedSide = "flipSide" | number | undefined;

/**
 * How many presses of the side toggle show `cardId`'s `side`, or null where the toggle never does: a chip naming a side
 * of the card on the sheet turns it over.
 */
export function sideStepShowing(subject: Subject, cardId: string, side: NamedSide): number | null {
  const own =
    (subject.card?.cardId as string | undefined) ??
    (subject.instanceId
      ? (tableGame(appSession().store.state.game)?.instances[subject.instanceId]?.cardId as string | undefined)
      : undefined);
  // From the side now shown, so a chip naming it does not turn the card away from it.
  for (let sideStep = subject.sideStep; sideStep < subject.sideStep + 3; sideStep += 1) {
    const toggle = rawSideToggleOf({ ...subject, sideStep });
    if (!toggle) return null;
    const shown = toggle.cardId ?? own;
    const showing =
      typeof side === "number"
        ? toggle.face.kind === "villainStage" && toggle.face.sideIndex === side
        : (toggle.face.kind === "flipSide") === (side === "flipSide");
    if (shown === cardId && showing) return sideStep;
  }
  return null;
}

/** Whether `subject` is stepped to a side read as printed, not the live one: its hand and tucked actions are not this side's. */
export function showsPrintedSide(subject: Subject): boolean {
  if (subject.sideStep === 0 || subject.card || subject.reference || !subject.instanceId) return false;
  const game = tableGame(appSession().store.state.game);
  if (!game) return false;
  const card = cardOf(game, subject.instanceId);
  return printedSideOf(card, shownFaceOf(game, subject.instanceId), rawSideToggleOf(subject), poolOf(game)) !== null;
}

/** Whose eyes this sheet reads a card in the game through, for its words, its face and its links alike. */
export const viewOf: ViewOf = (game, id) => {
  const { perspectiveId } = appSession().store.state;
  return perspectiveId ? inspectViewOf(game, id, perspectiveId, gameDeps(), handVisibleHere) : undefined;
};

const shownFaceOf = (game: GameState, id: InstanceId): CardFace => faceOf(game, id, viewOf(game, id));

/** A game's own cards by id (the pool it was built from), then the installed packs'. */
const poolOf =
  (game: { readonly cardPool: Readonly<Record<string, AnyCard>> }) =>
  (id: string): AnyCard | undefined =>
    game.cardPool[id] ?? hoverCardOf(id);

/** The payment the open payment mode says about this card, or null when none is open. */
function paymentOf(view: PaymentView | null): InspectPayment | null {
  if (!view) return null;
  // A card only a hand card could exhaust, when none has room for it: a tap on it changes nothing.
  const locked = new Set(
    view.tableSources
      .filter(
        (tile) => tile.exhaustFor && tile.lockedReason && !view.sources.some((s) => s.instanceId === tile.instanceId),
      )
      .map((tile) => tile.instanceId),
  );
  return {
    subjectInstanceId: view.subject,
    paid: view.paid,
    cost: view.requiredLabel,
    short: paymentShortBy(view),
    // By instance, not by option (`spendable` is keyed by option id: several options can share one instance): "is this
    // card usable at all", which every one of its options being spendable still answers the same way.
    spendableInstanceIds: new Set(
      [...view.spendable.values()].flatMap((source) => sourceCardsOf(source)).filter((id) => !locked.has(id)),
    ),
    notForInstanceIds: new Set(view.tableSources.filter((source) => source.notFor).map((source) => source.instanceId)),
  };
}

/** The sheet's subject: a card in a game, or a card from the content alone. Null when there is neither. */
export function modelOf(subject: Subject, board: BoardReads | null): InspectModel | null {
  if (subject.reference) return referenceInspectModel(subject.reference);
  if (subject.card) {
    const toggle = rawSideToggleOf(subject);
    const face = toggle?.face ?? subject.card.face;
    // Opened from a game played blind (a game log name), the stages not yet reached stay masked. Only then: the store
    // keeps the last game's config after it ends, and a builder's picker must not read it.
    const { state } = appSession().store;
    const blind = subject.card.fromGame ? blindRevealOf(state.config, state.game) : null;
    return cardInspectModel(lookupOf(subject)(toggle?.cardId ?? (subject.card.cardId as string)), face, blind);
  }
  const { store } = appSession();
  const state = store.state;
  if (!state.game || state.perspectiveId === null || !subject.instanceId) return null;
  const game = tableGame(state.game)!;
  // A card stepped to a side it is not on reads that side as printed (issues #532, #1493): the live sheet's stats,
  // traits and "Use" buttons are the side in play's, and would read as the other side's.
  const toggle = subject.sideStep > 0 ? rawSideToggleOf(subject) : null;
  const printedSide = printedSideOf(
    cardOf(game, subject.instanceId),
    shownFaceOf(game, subject.instanceId),
    toggle,
    poolOf(game),
  );
  if (printedSide) return cardInspectModel(printedSide.card, printedSide.face);
  // "A legal target for" reads targets, so only from kinds with nothing pending (#1365).
  const legal = state.legal ? settledActions(state.legal.actions) : null;
  return inspectModel(game, subject.instanceId, legal, state.perspectiveId, gameDeps(), {
    history: board?.cardHistory() ?? emptyCardHistoryLog(),
    payment: paymentOf(board?.paymentView() ?? null),
    looseCards: board?.looseCards ?? false,
    seesAs: handVisibleHere,
    ...(toggle ? { face: toggle.face } : {}),
  });
}

/**
 * The card, face and sides whose printed text this sheet lets a player read, for the cards that text names (#1679), or
 * null where the sheet hides it: a facedown card, a stage a blind game has not reached, a rules card. The other sides
 * count only where the side toggle offers them.
 */
export function readableCardOf(
  subject: Subject,
  model: InspectModel,
): { readonly card: AnyCard; readonly face: CardFace; readonly allSides: boolean } | null {
  if (subject.reference || model.hidden || model.masked) return null;
  const toggle = rawSideToggleOf(subject);
  const allSides = toggle !== null;
  if (subject.card) {
    const card = lookupOf(subject)(toggle?.cardId ?? (subject.card.cardId as string));
    return card ? { card, face: toggle?.face ?? subject.card.face, allSides } : null;
  }
  const game = tableGame(appSession().store.state.game);
  if (!game || !subject.instanceId) return null;
  const card = (toggle?.cardId !== undefined ? poolOf(game)(toggle.cardId) : null) ?? cardOf(game, subject.instanceId);
  return card ? { card, face: toggle?.face ?? shownFaceOf(game, subject.instanceId), allSides } : null;
}

/** The card and hero "Your play" is about: a player card, with its owner's hero in a game. Null for anything else. */
export function playSubjectOf(
  subject: Subject,
): { readonly cardId: string; readonly identityCardId: string | null } | null {
  if (subject.reference) return null;
  if (subject.card) return { cardId: subject.card.cardId as string, identityCardId: null };
  const game = tableGame(appSession().store.state.game);
  if (!game || !subject.instanceId) return null;
  const instance = getInstance(game, subject.instanceId);
  if (!instance?.ownerId) return null;
  const owner = game.players.find((player) => player.playerId === instance.ownerId);
  return {
    cardId: instance.cardId as string,
    identityCardId: (owner?.identity.cardId as string | undefined) ?? null,
  };
}
