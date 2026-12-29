/**
 * A hero's form cards and second decks as small cards at the hero (#659): `view/own-cards.ts` says which there are and
 * where they lie on a large table, `view/own-tiles.ts` on a small one, where they are tiles of their pictures.
 */
import type { InstanceId, PlayerId } from "@mc/engine";
import type { ArtSource } from "../../../art/art-source.js";
import { drawArt } from "../../../art/card-art.js";
import { gameDeps } from "../../../content/game-deps.js";
import { t, tPlural } from "../../../i18n/translate.js";
import { appSession } from "../../../session.js";
import { ink, signal, surface, typeRole } from "../../../tokens.js";
import { fillCardFoot, fillCardShape, strokeCardShape } from "../../../ui/card-frame.js";
import { textStyle } from "../../../ui/theme.js";
import { fitWrapped } from "../../../ui/widgets.js";
import type { FormCardGroup, FormCardView, SeparateDeckPile } from "../../../view/board-model.js";
import { settledActions } from "../../../view/pending-targets.js";
import { deckTopPlaysOf } from "../../../view/inspect-model.js";
import type { Rect } from "../../../view/layout.js";
import { deckWord } from "../../../view/ability-refusal.js";
import { outsideWords, ownDeckTitle, pressPlaces, unseenOutside, type OwnCard } from "../../../view/own-cards.js";
import { ownArt } from "../card-lift.js";
import { pileKey, type BoardDrawContext } from "../context.js";
import { focusKey, tileDim } from "../selection.js";
import { paintCardFace } from "./stacks.js";
import { drawTileArt } from "./tiles/tile-parts.js";

/** `card`: small and whole. `tile`: a cut of its picture, on a screen too small to tell a whole card by. */
export type OwnLook = "card" | "tile";

const WORDS = { size: 11, least: 16, line: 12, pad: 3 } as const;

/** Draws each of `cards` in the place with its number. */
export function drawOwnCards(
  ctx: BoardDrawContext,
  cards: readonly OwnCard[],
  places: readonly Rect[],
  look: OwnLook,
  /** Whose they are. */
  seat: PlayerId,
): void {
  const presses = pressPlaces(places);
  cards.forEach((own, index) => {
    const at: Spot = { ...places[index]!, press: presses[index]! };
    if (own.kind === "form") drawForm(ctx, at, own.card, own.single, look);
    else if (own.kind === "forms") drawFormSet(ctx, at, own.group, look);
    else if (own.kind === "deck") drawDeck(ctx, at, own.deck, seat);
    else if (own.kind === "used") drawUsed(ctx, at, own.deck, seat);
    else drawOut(ctx, at, own.deck);
  });
}

/** A card's place, and where it is pressed. */
interface Spot extends Rect {
  readonly press: Rect;
}

/** A card's press, with the focus ring on the card itself. */
function press(ctx: BoardDrawContext, at: Spot, id: InstanceId, onTap: () => void): void {
  ctx.makeTapTarget(at.press, id, onTap);
  ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: id }), at);
}

/** Words on a dark plate along the foot (or the head) of a card: as few lines as they need, up to three. */
function drawWords(ctx: BoardDrawContext, card: Rect, words: string, dim: number, color: number, over = false): void {
  const { scene } = ctx;
  const g = scene.add.graphics();
  const text = scene.add.text(0, 0, words, {
    ...textStyle({ ...typeRole.rowTitle, size: WORDS.size, lineHeight: 1 }, color, dim),
    align: "center",
  });
  fitWrapped(text, card.width - WORDS.pad * 2, 3, WORDS.size);
  const height = Math.max(WORDS.least, Math.ceil(text.height) + 4);
  const plate: Rect = { x: card.x, y: over ? card.y : card.y + card.height - height, width: card.width, height };
  g.fillStyle(surface.ink.hex, 0.88);
  if (over) g.fillRoundedRect(plate.x, plate.y, plate.width, plate.height, { tl: 4, tr: 4, bl: 0, br: 0 });
  else fillCardFoot(g, plate, card);
  text.setPosition(plate.x + (plate.width - text.width) / 2, plate.y + (plate.height - text.height) / 2);
}

function drawFormFace(
  ctx: BoardDrawContext,
  at: Rect,
  card: FormCardView,
  look: OwnLook,
  { dark, foot }: { readonly dark: boolean; readonly foot: string | null },
): void {
  const { scene } = ctx;
  const id = card.instanceId;
  const from = scene.children.list.length;
  const dim = tileDim(ctx.controller.selection, id);
  paintCardFace(ctx, at, at, { id, art: card.art, dark, usable: !dark }, (alpha) => {
    const drawn =
      look === "tile"
        ? drawTileArt(ctx, at, card.art, alpha)
        : drawArt(scene, ctx.art.request(scene, card.art), at, { fit: "cover", alpha }) !== null;
    if (!drawn && foot !== card.name) drawWords(ctx, at, card.name, alpha, surface.paper.hex, card.tokens === null);
  });
  if (foot !== null) drawWords(ctx, at, foot, dim, dark ? surface.paper.hex : signal.caution.hex);
  // Threat and counters the card holds (Nick Fury's suit form).
  if (card.tokens) drawWords(ctx, at, card.tokens, dim, surface.paper.hex, true);
  ownArt(ctx.frame, scene, id, from);
}

/** Gold while it is in force, dark while it lies facedown; a card that is one form on each side says the other. */
function drawForm(ctx: BoardDrawContext, at: Spot, card: FormCardView, single: boolean, look: OwnLook): void {
  const inForce = single || card.active;
  const flips = single && card.otherFace ? t("board.note.flipsTo", { name: card.otherFace.toUpperCase() }) : null;
  const foot = flips ?? (look === "tile" ? card.name : inForce ? t("board.note.formActive") : null);
  drawFormFace(ctx, at, card, look, { dark: !inForce, foot });
  press(ctx, at, card.instanceId, () => ctx.controller.onCharacterTap(card.instanceId));
}

/** The form in force, or the first, standing for the whole set, which a press lays out to read. */
function drawFormSet(ctx: BoardDrawContext, at: Spot, { title, cards }: FormCardGroup, look: OwnLook): void {
  const front = cards.find((card) => card.active) ?? cards[0]!;
  drawFormFace(ctx, at, front, look, { dark: !front.active, foot: `${cards.length} ${title}` });
  const ids = cards.map((card) => card.instanceId);
  const open = (): void => ctx.openPile(title, ids);
  ctx.frame.cardActivate.set(front.instanceId, open);
  press(ctx, at, front.instanceId, open);
}

/** A pile's top card with its count and name under it, or an outline with them where it is empty. */
function drawPile(
  ctx: BoardDrawContext,
  at: Rect,
  pile: {
    readonly count: number;
    readonly name: string;
    readonly top: InstanceId | null;
    readonly art: ArtSource | null;
    readonly playable: boolean;
  },
): void {
  const { scene } = ctx;
  const words = `${pile.count} ${pile.name}`;
  if (pile.top === null) {
    strokeCardShape(scene.add.graphics().lineStyle(2, surface.paper.hex, 0.35), at);
    drawWords(ctx, at, words, ink.meta, surface.paper.hex);
    return;
  }
  // The cards under the top one.
  if (pile.count > 1)
    fillCardShape(scene.add.graphics().fillStyle(surface.ink.hex, 1), { ...at, x: at.x + 3, y: at.y + 3 });
  const face = { id: pile.top, art: pile.art, dark: false, usable: pile.playable };
  paintCardFace(ctx, at, at, face, (alpha) =>
    drawArt(scene, ctx.art.request(scene, pile.art), at, { fit: "cover", alpha }),
  );
  drawWords(ctx, at, words, tileDim(ctx.controller.selection, pile.top), surface.paper.hex);
}

/** Whether the top card of a deck can be played this moment: a press on it leads to the ability that does. */
function playsNow(ctx: BoardDrawContext, top: InstanceId, seat: PlayerId): boolean {
  const { legal } = appSession().store.state;
  if (!ctx.game || !ctx.marks || !legal || ctx.controller.selection.kind !== "idle") return false;
  const actions = settledActions(legal.actions);
  return deckTopPlaysOf(ctx.game, top, actions, seat, gameDeps(), true).plays.length > 0;
}

function drawDeck(ctx: BoardDrawContext, at: Spot, deck: SeparateDeckPile, seat: PlayerId): void {
  const top = deck.topInstanceId;
  drawPile(ctx, at, {
    count: deck.deckCount,
    name: deckWord(deck.name),
    top,
    art: deck.topArt,
    playable: top !== null && deck.topFaceup && playsNow(ctx, top, seat),
  });
  ctx.frame.pileRects.set(pileKey("separateDeck", seat, deck.name), at);
  if (top !== null) press(ctx, at, top, () => ctx.controller.onCharacterTap(top));
}

/** The deck's own discard pile, which a press lays out, as it does the player's. */
function drawUsed(ctx: BoardDrawContext, at: Spot, deck: SeparateDeckPile, seat: PlayerId): void {
  const top = deck.discardTopInstanceId;
  const name = t("board.pile.loose.used");
  drawPile(ctx, at, { count: deck.discardCount, name, top, art: deck.discardTopArt, playable: false });
  ctx.frame.pileRects.set(pileKey("separateDiscard", seat, deck.name), at);
  if (top === null) return;
  const open = (): void => ctx.openPile(t("board.ownCards.usedPile", { deck: deckWord(deck.name) }), deck.discard);
  ctx.frame.cardActivate.set(top, open);
  press(ctx, at, top, open);
}

/**
 * Where the deck's cards are that are out of it ("In play: Defeat the Hydra on Rhino"), in words: they lie there. How
 * many are out where that is too long for the tile, or the number alone; a press says the rest.
 */
function drawOut(ctx: BoardDrawContext, at: Spot, deck: SeparateDeckPile): void {
  const { scene } = ctx;
  const [first] = deck.outside;
  const ids = deck.outside.map((card) => card.instanceId);
  const g = scene.add.graphics();
  fillCardShape(g.fillStyle(surface.ink.hex, 0.72), at);
  strokeCardShape(g.lineStyle(1.5, surface.paper.hex, 0.5), at);
  const count = ids.length;
  const text = scene.add.text(0, 0, "", {
    ...textStyle({ ...typeRole.rowTitle, size: WORDS.size, lineHeight: 1 }, surface.paper.hex),
    align: "center",
  });
  for (const words of [
    ...(count === 1 ? [outsideWords(first!)] : []),
    tPlural("board.ownCards.out", count, { deck: deckWord(deck.name) }),
    String(count),
  ]) {
    text.setText(words);
    fitWrapped(text, at.width - WORDS.pad * 2, Math.max(1, Math.floor((at.height - 6) / WORDS.line)), WORDS.size);
    // Cut short, it ends in other words than it was given.
    if (text.text === words) break;
  }
  text.setPosition(at.x + (at.width - text.width) / 2, at.y + (at.height - text.height) / 2);
  const open = (): void => (ids.length === 1 ? ctx.inspect(ids[0]!) : ctx.openPile(ownDeckTitle(deck), ids));
  // A card that lies on the table keeps its focus stop there.
  const unseen = unseenOutside(deck);
  const id = unseen?.instanceId ?? ids[0]!;
  const key = focusKey({ kind: "card", instanceId: id });
  const lies = unseen ? undefined : ctx.frame.focusRects.get(key);
  press(ctx, at, id, open);
  if (lies) ctx.frame.focusRects.set(key, lies);
  if (unseen) ctx.frame.cardActivate.set(id, open);
}
