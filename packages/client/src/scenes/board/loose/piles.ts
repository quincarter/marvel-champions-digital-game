/**
 * The piles of a loose-cards table: bare stacks with a plate at the foot reading the count ("21 deck"), or on a
 * phone a darkened back with the count large in its middle. The villain side's piles, and the player's own where the table
 * gives them a place apart from the hand.
 */

import type Phaser from "phaser";
import { pileRunOut, ink, signal, surface, typeRole } from "../../../tokens.js";
import { t } from "../../../i18n/translate.js";
import { drawArt } from "../../../art/card-art.js";
import type { ArtSource } from "../../../art/art-source.js";
import { textStyle } from "../../../ui/theme.js";
import { fillCardFoot, fillCardShape, strokeCardShape } from "../../../ui/card-frame.js";
import { fitText, fitTight, fitWrapped, label } from "../../../ui/widgets.js";
import type { BoardModel } from "../../../view/board-model.js";
import { shortPileName } from "../../../view/encounter-pile-layout.js";
import type { Rect } from "../../../view/layout.js";
import { encounterPilesOf, loosePileSlots } from "../../../view/loose-piles.js";
import type { BoardDrawContext } from "../context.js";
import { bindPile } from "../bind-pile.js";
import { isCardBack } from "./tiles/tile-parts.js";
import { drawMyPiles, tintRunOut } from "../piles.js";
import { pileKey } from "../context.js";
import { slidesAs } from "../slide-tag.js";

/** The count over its word in the middle of a pile, or beside it where the pile is low. */
function drawPileCount(
  scene: Phaser.Scene,
  box: Rect,
  countLabel: string,
  name: string,
  count: number,
  runsOut: boolean,
): void {
  if (count > 0) fillCardShape(scene.add.graphics().fillStyle(surface.inkOnHue.hex, 0.62), box);
  const alpha = count === 0 ? ink.secondary : 1;
  const wordRole = { ...typeRole.rowTitle, size: 12 };
  const number = scene.add.text(0, 0, countLabel, textStyle(typeRole.stat, surface.paper.hex, alpha)).setOrigin(0.5);
  const word = scene.add.text(0, 0, name, textStyle(wordRole, surface.paper.hex, alpha)).setOrigin(0.5);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const low = box.height < 48;
  if (low && number.displayWidth + 5 + word.displayWidth <= box.width - 6) {
    const across = number.displayWidth + 5 + word.displayWidth;
    number.setPosition(cx - across / 2 + number.displayWidth / 2, cy);
    word.setPosition(cx + across / 2 - word.displayWidth / 2, cy);
    return;
  }
  fitText(number, box.width - 4, typeRole.stat.size);
  fitTight(word, box.width - 4, wordRole.size);
  number.setPosition(cx, cy - (low ? 7 : 9));
  word.setPosition(cx, cy + (low ? 8 : 10));
  // The red wash and edge say it on a pile too low for the word.
  if (!runsOut || box.height < 64) return;
  const tag = scene.add
    .text(cx, cy + 25, pileRunOut.name, textStyle({ ...wordRole, size: 11 }, signal.caution.hex))
    .setOrigin(0.5);
  fitTight(tag, box.width - 4, 11);
}

/** A stack of cards lying on the table: the top card (or an empty outline) and the plate at its foot. */
export function drawBarePile(
  ctx: BoardDrawContext,
  box: Rect,
  name: string,
  count: number,
  art: ArtSource | null,
  _caption?: "top" | "foot",
  runsOut = false,
  countLabel = String(count),
): number {
  const { scene } = ctx;
  const g = scene.add.graphics();
  if (count === 0) strokeCardShape(g.lineStyle(2, surface.paper.hex, 0.35), box);
  else {
    // The cards under the top one.
    if (count > 1) fillCardShape(g.fillStyle(surface.ink.hex, 1), { ...box, x: box.x + 3, y: box.y + 3 });
    fillCardShape(g.fillStyle(surface.ink.hex, 1), box, 1);
    fillCardShape(g.fillStyle(surface.parchment.hex, 1), box);
    drawArt(scene, ctx.art.request(scene, art), box, { fit: "cover" });
  }
  if (runsOut) tintRunOut(scene.add.graphics(), box);
  // On a phone's small pile the count over a back is large, in the middle of the darkened cards.
  const phone = ctx.formFactor === "phone" || ctx.formFactor === "phoneLandscape";
  if (count === 0 || (phone && isCardBack(art))) {
    drawPileCount(scene, box, countLabel, name, count, runsOut);
    return 0;
  }

  const height = Math.min(30, Math.max(16, Math.round(box.height * 0.24)));
  const plate: Rect = { x: box.x, y: box.y + box.height - height, width: box.width, height };
  const pg = scene.add.graphics();
  fillCardFoot(pg.fillStyle(surface.ink.hex, 0.88), plate, box);
  const alpha = count === 0 ? ink.meta : 1;
  const role = height >= 24 ? typeRole.stat : typeRole.statSmall;
  const number = scene.add.text(0, 0, countLabel, textStyle(role, surface.paper.hex, alpha)).setOrigin(0, 0.5);
  const words = runsOut ? `${name} · ${pileRunOut.name}` : name;
  const wordRole = phone ? typeRole.label : { ...typeRole.rowTitle, size: 12 };
  const word = label(scene, 0, 0, words, wordRole, surface.paper.hex, alpha).setOrigin(0, 0.5);
  const gap = phone ? 4 : 2;
  // Both a little smaller, before the word has to leave the plate.
  if (!phone && number.width + gap + 6 + word.width > box.width) {
    number.setFontSize(typeRole.statSmall.size);
    word.setFontSize(typeRole.label.size);
  }
  const middle = plate.y + height / 2;
  // A narrow pile has no room for both on the plate: the word goes along the top of the card.
  const besides = box.width - number.width - gap - 6;
  if (besides >= word.width) {
    fitText(word, besides, Number.parseFloat(String(word.style.fontSize)));
    const x = box.x + (box.width - number.width - gap - word.displayWidth) / 2;
    number.setPosition(x, middle);
    word.setPosition(x + number.width + gap, middle);
  } else {
    fitText(number, box.width - 4, role.size);
    number.setPosition(box.x + (box.width - number.displayWidth) / 2, middle);
    word.setLetterSpacing(0);
    fitTight(word, box.width - 2, wordRole.size);
    const x = box.x + (box.width - word.displayWidth) / 2;
    const chip = scene.add.graphics().fillStyle(surface.ink.hex, 0.88);
    chip.fillRect(x - 2, box.y + 2, word.displayWidth + 4, 14);
    scene.children.bringToTop(word);
    word.setPosition(x, box.y + 9);
  }
  return height;
}

/**
 * The player's deck and discard in the place the table gives them. Drawn with the table's zones, not with the hand,
 * so they scroll under the pinned hand and chrome as the other zones do.
 */
export function drawLooseMyPiles(ctx: BoardDrawContext, rect: Rect, model: BoardModel, slotsOf = loosePileSlots): void {
  const [deck, discard] = slotsOf(rect, 2);
  drawMyPiles(ctx, { deck: deck!, discard: discard! }, model, drawBarePile, t("board.pile.loose.used"));
}

/** The villain side's piles (`encounterPilesOf`). */
export function drawLooseEncounter(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  slotsOf = loosePileSlots,
): void {
  const { scene } = ctx;
  // The villain side's other piles and its set-aside cards are in the scenario strip (`scenario-strip.ts`).
  const piles = encounterPilesOf(model, { deck: t("board.pile.deck"), discard: t("board.pile.loose.used") }).filter(
    (pile) => pile.kind === "encounterDeck" || pile.kind === "encounterDiscard",
  );
  const slots = slotsOf(rect, piles.length);
  piles.forEach((pile, index) => {
    const { kind, name, count, countLabel, art } = pile;
    const from = scene.children?.list.length ?? 0;
    const box = slots[index]!;
    const runsOut = model.encounterRunsOut && (kind === "encounterDeck" || kind === "encounterDiscard");
    // A faceup top card (Falcon's hero form) says its name and boost over the art, or its boost on the plate.
    const shown = kind === "encounterDeck" && count > 0 ? model.encounterDeckTop : null;
    const roomy = shown !== null && box.height >= 100;
    const word = shown && !roomy ? `${name} · ${shown.boostLine}` : name;
    const foot = drawBarePile(ctx, box, word, count, art, "foot", runsOut, countLabel);
    if (shown && roomy) {
      const band: Rect = { x: box.x, y: box.y + box.height - foot - 34, width: box.width, height: 34 };
      scene.add
        .graphics()
        .fillStyle(surface.ink.hex, 0.9)
        .fillRect(band.x, band.y, band.width, band.height)
        .fillStyle(signal.caution.hex, 1)
        .fillRect(band.x, band.y, 3, band.height);
      const role = { ...typeRole.label, size: 9 };
      const cardName = label(scene, band.x + 7, band.y + 4, shown.name, role, surface.paper.hex, 1);
      fitWrapped(cardName, band.width - 10, 1, 9);
      if (cardName.text !== shown.name) {
        cardName.setText(shortPileName(shown.name)).setFontSize(9);
        fitWrapped(cardName, band.width - 10, 1, 9);
      }
      const boostRole = { ...typeRole.label, size: 11 };
      const boost = label(
        scene,
        band.x + 7,
        band.y + band.height - 3,
        shown.boostLine,
        boostRole,
        signal.caution.hex,
        1,
      );
      fitText(boost.setOrigin(0, 1), band.width - 10, 11);
    }
    bindPile(ctx, box, pile, { foot, runsOut });
    // Each pile by name: setup shuffles the deck alone.
    slidesAs(scene, from, pileKey(kind as "encounterDeck" | "encounterDiscard"));
  });
}
