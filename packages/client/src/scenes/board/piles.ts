/**
 * Your own deck and discard, drawn as the piles they are.
 *
 * They were a count in the hand's caption ("deck 28 · discard 3"), which left a
 * drawn card nowhere to fly from and a discarded one nowhere to land — both just
 * appeared (`view/travel.ts`). Each pile now registers its rect in the frame's
 * `pileRects`, which is what `motion.ts#pileAnchor` resolves a deck or discard
 * move to.
 *
 * The deck shows the player card back: it is a facedown stack, and its count is
 * all anyone may know about it. The discard is open information, so it shows its
 * top card faceup, and a tap opens that card with ◂ ▸ through the rest of the pile.
 */

import { t } from "../../i18n/translate.js";
import { handTagWord } from "../../view/hand-reason.js";
import type Phaser from "phaser";
import type { ArtSource } from "../../art/art-source.js";
import { CARD_BACKS } from "../../art/art-source.js";
import { drawArt } from "../../art/card-art.js";
import { accent, ink, pileRunOut, signal, surface, typeRole, type TypeSpec } from "../../tokens.js";
import { cssOf, textStyle } from "../../ui/theme.js";
import { fitText, label } from "../../ui/widgets.js";
import type { BoardModel, DeckTopView } from "../../view/board-model.js";
import type { HandRowLayout } from "../../view/hand-row.js";
import type { Rect } from "../../view/layout.js";
import { rectContains } from "../../view/card-hover.js";
import { specsForShortcuts } from "../../ui/glyph-hints.js";
import { pileKey, type BoardDrawContext } from "./context.js";
import { focusKey } from "./selection.js";
import {
  iconFontReady,
  resourceFill,
  resourceGlyph,
  resourceGlyphSpec,
  resourceInk,
} from "../../view/resource-glyphs.js";
import { addTapTarget } from "./tap-target.js";
import { hintTop, PILE_HINT } from "../../view/loose-piles.js";
import { paintCardPanel } from "../../ui/card-frame.js";

/** How one pile is painted (`drawPile`'s arguments); returns how much of the box's foot its count takes. */
export type PilePainter = (
  ctx: BoardDrawContext,
  box: Rect,
  name: string,
  count: number,
  art: ArtSource | null,
  caption?: "top" | "foot",
  runsOut?: boolean,
) => number;

/** Draws both piles, at the hand's row or wherever the table puts them. */
export function drawMyPiles(
  ctx: BoardDrawContext,
  row: Pick<HandRowLayout, "deck" | "discard">,
  model: BoardModel,
  paint: PilePainter = drawPile,
  /** The discard's word, where the table calls it something else. */
  discardName?: string,
): void {
  const { scene } = ctx;
  const narrow = row.deck.width < 64;
  const shown = model.myDeckTop;
  let deckFoot: number | null = null;
  if (shown) drawDeckTop(ctx, row.deck, model.myPiles.deck, shown, narrow, model.myDeckRunsOut, paint);
  else
    deckFoot = paint(
      ctx,
      row.deck,
      t("board.pile.deck"),
      model.myPiles.deck,
      CARD_BACKS.player,
      "top",
      model.myDeckRunsOut,
    );
  const discardFoot = paint(
    ctx,
    row.discard,
    discardName ?? t(narrow ? "board.pile.discardShort" : "board.pile.discard"),
    model.myPiles.discard,
    model.myDiscardTop,
  );

  ctx.frame.pileRects.set(pileKey("deck", model.perspectiveId), row.deck);
  // Magik's faceup top card keeps its own tap (play it); R3 / the deck key still reach the list.
  const deckLeftTabs = ctx.deckLeftTabs();
  if (deckLeftTabs.includes("hero") && !shown) {
    const open = (): void => ctx.openDeckLeft("hero");
    addTapTarget(scene, row.deck, { onTap: open, onInspect: open, key: "deck-left:hero" });
  }
  if (deckLeftTabs[0] === "hero") drawDeckLeftGlyph(ctx, row.deck, deckFoot, model.myDeckRunsOut);
  ctx.frame.pileRects.set(pileKey("discard", model.perspectiveId), row.discard);

  const top = model.myDiscard[0];
  if (top) {
    // The top card's rect is registered so the mouse hover popover reads it, as it does the encounter piles.
    ctx.frame.hitRects.set(top, row.discard);
    addTapTarget(scene, row.discard, {
      onTap: () => ctx.openPile(t("board.pile.discardPile"), model.myDiscard),
      onInspect: () => ctx.inspect(top, model.myDiscard),
    });
    // A focus stop for the pad and keyboard (A / Enter opens the pile as a tap does), with the shortcut's own glyph
    // (L3, or 5 / 6) over the pile's art: desktop and tablet landscape only, like every glyph.
    ctx.frame.focusRects.set(focusKey({ kind: "discard" }), row.discard);
    if (ctx.glyphsFit) {
      const box = row.discard;
      ctx.hints.custom(
        // Not under a hold layer, and not as the 5 / 6 key while a direct pick is open: digits pick candidates then.
        (set, snapshot, layer) =>
          layer === null &&
          !underPrompt(ctx, box, hintTop(box, discardFoot)) &&
          !(set === "keyboard" && ctx.controller.pickIds() !== null)
            ? specsForShortcuts(["discard"], snapshot)
            : null,
        PILE_HINT,
        ({ width }) => ({
          x: box.x + (box.width - width) / 2,
          y: box.y + hintTop(box, discardFoot),
        }),
        { ground: "ink" },
      );
    }
  }
}

/** A question's box has grown over the pile's glyph, which would lie on the box: glyphs are drawn over everything. */
const underPrompt = (ctx: BoardDrawContext, pile: Rect, top: number): boolean =>
  ctx.frame.promptBoxes.some((box) => rectContains(box, pile.x + pile.width / 2, pile.y + top + PILE_HINT / 2));

/**
 * The R3 / deck key glyph over the deck the shortcut opens: desktop and tablet landscape only, like every glyph. `foot`
 * is what the pile's painter gave back.
 */
export function drawDeckLeftGlyph(ctx: BoardDrawContext, box: Rect, foot: number | null = null, runsOut = false): void {
  if (!ctx.glyphsFit) return;
  ctx.hints.custom(
    // As the discard's: not under a hold layer, and not as the digit key while a direct pick is open.
    (set, snapshot, layer) =>
      layer === null &&
      !underPrompt(ctx, box, hintTop(box, foot, runsOut)) &&
      !(set === "keyboard" && ctx.controller.pickIds() !== null)
        ? specsForShortcuts(["deckLeft"], snapshot)
        : null,
    PILE_HINT,
    ({ width, height }) => ({
      x: box.x + (box.width - width) / 2,
      y: box.y + hintTop(box, foot, runsOut, height),
    }),
    { ground: "ink" },
  );
}

/**
 * The deck while the engine shows its top card (Magik, 45030a): the stack with that card's face, labeled "top card",
 * the count kept, and the card's resource icons spelled out in words (her upgrades and spells read them). Tapping plays
 * it as a hand card is played when the engine says it can be; otherwise it opens Inspect, which carries the reason.
 */
function drawDeckTop(
  ctx: BoardDrawContext,
  box: Rect,
  count: number,
  shown: DeckTopView,
  narrow: boolean,
  runsOut = false,
  paint: PilePainter = drawPile,
): void {
  const { scene } = ctx;
  const { card } = shown;
  const foot = paint(ctx, box, t(narrow ? "board.pile.top" : "board.pile.topCard"), count, card.art, "top", runsOut);

  // Narrow: the icon font's pictures alone. Wide: the type's word (a plain-letter fallback keeps the word too).
  const iconsUsable = narrow && iconFontReady();
  const icons = card.resourceIcons.map((icon) => (narrow ? resourceGlyph(icon, iconsUsable) : icon));
  const band = 16;
  let bottom = box.y + box.height - foot;
  const strip = (text: string, ground: number, fg: number, y: number, spec: TypeSpec = typeRole.label): void => {
    const g = scene.add.graphics();
    g.fillStyle(ground, 0.92).fillRect(box.x + 3, y, box.width - 6, band);
    fitText(
      label(
        scene,
        box.x + box.width / 2,
        y + band / 2,
        spec === typeRole.label ? text.toUpperCase() : text,
        spec,
        fg,
        1,
      ).setOrigin(0.5),
      box.width - 10,
      typeRole.label.size,
    );
  };
  if (icons.length > 0) {
    bottom -= band;
    // One chip per resource in its printed color (the glyph or the word still names the type).
    const chipW = (box.width - 6) / icons.length;
    icons.forEach((text, index) => {
      const type = card.resourceIcons[index]!;
      const x = box.x + 3 + index * chipW;
      const chipG = scene.add.graphics();
      chipG.fillStyle(resourceFill(type), 0.95).fillRect(x, bottom, chipW, band);
      chipG.lineStyle(1, surface.ink.hex, 1).strokeRect(x + 0.5, bottom + 0.5, chipW - 1, band - 1);
      fitText(
        label(
          scene,
          x + chipW / 2,
          bottom + band / 2,
          iconsUsable ? text : text.toUpperCase(),
          iconsUsable ? resourceGlyphSpec(typeRole.label, true) : typeRole.label,
          resourceInk(type),
          1,
        ).setOrigin(0.5),
        chipW - 2,
        typeRole.label.size,
      );
    });
  }
  // What the engine charges from the top, in numbers: "1→0" in the heal green, or the reason in two words.
  if (shown.playable) {
    const price =
      card.currentCost === null ? t("board.pile.play") : t("board.pile.playCost", { cost: card.currentCost });
    bottom -= band;
    strip(price, signal.heal.hex, surface.paper.hex, bottom);
  } else if (shown.tag) {
    bottom -= band;
    strip(handTagWord(shown.tag), surface.ink.hex, signal.caution.hex, bottom);
  }

  const id = card.instanceId;
  ctx.frame.hitRects.set(id, box);
  const open = (): void => ctx.inspect(id, [id]);
  ctx.makeTapTarget(box, id, shown.playable ? () => ctx.controller.tapHandCard(id) : open);
}

/**
 * One pile box: a facedown stack (no `art`, or a card back) or a faceup top
 * card, a name label, and a count chip. Shared with `zones.ts`'s separate-deck
 * piles (Doctor Strange's Invocation deck), which are drawn the same way —
 * a stack with a count, whether its top card happens to be visible or not.
 */
export function drawPile(
  ctx: BoardDrawContext,
  box: Rect,
  name: string,
  count: number,
  art: ArtSource | null,
  /** "foot" puts the name in the count's chip at the pile's foot, clear of the card name along the top of its art. */
  caption: "top" | "foot" = "top",
  /** The next round will empty this deck (issue #769): a light red wash and a "LOW" tag, so it is not color alone. */
  runsOut = false,
): number {
  const { scene } = ctx;
  const g = scene.add.graphics();
  if (count === 0) {
    // An empty pile keeps its place, as a faint outline on the ink ground.
    g.lineStyle(2, surface.paper.hex, 0.3).strokeRect(box.x, box.y, box.width, box.height);
  } else {
    paintCardPanel(g, box, "rest");
  }

  const inner: Rect = { x: box.x + 3, y: box.y + 3, width: box.width - 6, height: box.height - 6 };
  const drawn = count > 0 && drawArt(scene, ctx.art.request(scene, art), inner, { fit: "cover" }) !== null;
  if (runsOut) tintRunOut(scene.add.graphics(), box);
  // Paper on the ink ground or over art (on an ink chip); ink on the paper frame a missing scan leaves.
  const onPaper = count > 0 && !drawn;
  const color = onPaper ? surface.ink.hex : surface.paper.hex;

  // A card-sized pile (the hand row's) has room for a name bigger than the 9px caption size.
  const nameRole = box.height >= 90 && box.width >= 64 ? { ...typeRole.label, size: 11 } : typeRole.label;
  const title = label(
    scene,
    box.x + box.width / 2,
    box.y + 6,
    runsOut ? `${name} · ${pileRunOut.name}` : name,
    nameRole,
    color,
    count === 0 ? ink.meta : 1,
  ).setOrigin(0.5, 0);
  // At the foot the name rides in the count's chip instead (below), so the pile's top card keeps its own title in view.
  const atFoot = caption === "foot" && drawn;
  if (atFoot) title.setVisible(false);
  if (drawn && !atFoot) title.setPadding(4, 2, 4, 2).setBackgroundColor(cssOf(surface.ink.hex, 0.85));
  fitText(title, box.width - 8, nameRole.size);

  const chipHeight = Math.min(22, Math.max(16, Math.round(box.height * 0.22)));
  const chip: Rect = { x: box.x + 3, y: box.y + box.height - 3 - chipHeight, width: box.width - 6, height: chipHeight };
  if (drawn) {
    const cg = scene.add.graphics();
    cg.fillStyle(surface.ink.hex, 0.8).fillRect(chip.x, chip.y, chip.width, chip.height);
  }
  const number = scene.add
    .text(
      chip.x + chip.width / 2,
      chip.y + chip.height / 2,
      String(count),
      textStyle(chipHeight < 20 ? typeRole.statSmall : typeRole.stat, color, count === 0 ? ink.meta : 1),
    )
    .setOrigin(0.5);
  fitText(number, chip.width - 4, chipHeight < 20 ? typeRole.statSmall.size : typeRole.stat.size);
  if (atFoot) {
    // "DECK" at the chip's left, the count where it always is: the chip is on ink, the words in paper.
    const tag = label(scene, chip.x + 5, chip.y + chip.height / 2, name, typeRole.label, color, 1).setOrigin(0, 0.5);
    fitText(tag, Math.max(10, chip.width / 2 - number.width / 2 - 8), typeRole.label.size);
  }
  return chipHeight + 3;
}

/** The light red wash (and an edge in the same red) over a pile the next round will empty. */
export function tintRunOut(g: Phaser.GameObjects.Graphics, box: Rect): void {
  g.fillStyle(accent.heroRed.hex, pileRunOut.alpha).fillRect(box.x, box.y, box.width, box.height);
  g.lineStyle(2, accent.heroRed.hex, 1).strokeRect(box.x + 1, box.y + 1, box.width - 2, box.height - 2);
}
