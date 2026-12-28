/**
 * Draws a pending choice's source card at readable size — the thing a "hero response is to discard a card" or a
 * "villain attacks and i can pay for a card to interrupt" popup was missing (PLAN.md Phase 4, the reported bug this
 * module and `view/choice-source-panel.ts` exist to fix). One draw routine, shared by the choice sheet's rail/strip
 * (`scenes/choice.ts`) and the villain-phase inline interrupt's own compact strip (`scenes/villain-phase.ts`), so the
 * two surfaces can never draw the same view model two different ways.
 *
 * Pure rendering: every field it draws already comes from `ChoiceSourcePanel`. Hold or right-click the art opens
 * Inspect for the card's full text (`ui/hold-target.ts`, the table's own card gesture) — this panel itself only ever
 * shows a name, a type line (rail only), the ability/cost line, and as much rules text as its own placement fits.
 */

import type Phaser from "phaser";
import type { SetupInstructionSource } from "@mc/engine";
import { cardArt, drawArt } from "../art/card-art.js";
import type { ChoiceSourcePanel } from "../view/choice-source-panel.js";
import type { Rect } from "../view/layout.js";
import { instructionHeaderName } from "../view/choice-source.js";
import { setupCallCopyFor } from "../campaign/story.js";
import { askingText, COMPACT_SOURCE_HEIGHT } from "../view/choice-compact.js";
import { sourceStripPlacement, type SourcePanelPlacement } from "../view/choice-source-panel-layout.js";
import { RULES_TEXT_TABLE_LINES, ink, surface, typeRole, type TypeSpec } from "../tokens.js";
import { noteHoverCard, noteHoverCardId } from "./card-hover-preview.js";
import { bindHoldTarget } from "./hold-target.js";
import { t } from "../i18n/translate.js";
import { textStyle } from "./theme.js";
import { fitText, label, paintPanel } from "./widgets.js";
import { fillCardShape } from "./card-frame.js";

/** Returns whether the rules text is shown whole. */
export function drawSourceCardPanel(
  scene: Phaser.Scene,
  placement: SourcePanelPlacement,
  panel: ChoiceSourcePanel,
  onInspect?: () => void,
): boolean {
  const outer = placement.mode === "rail" ? placement.rail : placement.strip;
  if (outer.width <= 0 || outer.height <= 0) return false;

  const g = scene.add.graphics();
  paintPanel(g, outer, "card", "rest");

  const art = placement.mode === "rail" ? placement.art : placement.thumb;
  if (art.width > 0 && art.height > 0) {
    const artFill = scene.add.graphics();
    fillCardShape(artFill.fillStyle(surface.parchment.hex, 1), art);
    const key = cardArt(scene).request(scene, panel.art);
    if (!drawArt(scene, key, art, { fit: "contain" })) {
      label(
        scene,
        art.x + art.width / 2,
        art.y + art.height / 2,
        "no scan",
        typeRole.label,
        surface.ink.hex,
        ink.meta,
      ).setOrigin(0.5);
    }
  }

  // The whole panel opens the card, not just the thumbnail: its text and "Tap the card to read it all" are the
  // obvious things to tap.
  if (onInspect) {
    const zone = scene.add
      .zone(outer.x, outer.y, outer.width, outer.height)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });
    bindHoldTarget(scene, zone, { key: `source:${panel.instanceId}`, onTap: onInspect, onInspect });
    // The art is a target of its own over the panel's, so the mouse hover popover (`ui/card-hover-preview.ts`)
    // finds a card-shaped target under the pointer and opens on it, as it does on the table (issue #149). A press on
    // it does what a press anywhere on the panel does.
    if (art.width > 0 && art.height > 0) {
      const artZone = scene.add
        .zone(art.x, art.y, art.width, art.height)
        .setOrigin(0, 0)
        .setInteractive({ useHandCursor: true });
      bindHoldTarget(scene, artZone, { key: `source-art:${panel.instanceId}`, onTap: onInspect, onInspect });
      // The popover shows the side the panel quotes, as the tap does.
      if (panel.otherSide) noteHoverCardId(scene, panel.otherSide.cardId, art, false, panel.otherSide.face);
      else noteHoverCard(scene, panel.instanceId, art);
    }
  }

  const { x: textX, y: textY, width: textWidth, height: textHeight } = placement.text;
  if (textWidth <= 0 || textHeight <= 0) return false;

  // The compact strip has no height to spare for the caption: the name and rules text matter more there.
  let cursorY = textY;
  if (placement.mode === "rail") {
    label(
      scene,
      textX,
      textY,
      panel.caption ?? t("choice.sourcePanel.caption"),
      typeRole.label,
      surface.ink.hex,
      ink.label,
    );
    cursorY += 13;
  }

  const nameSize = placement.mode === "rail" ? 15 : 13;
  const nameText = scene.add
    .text(textX, cursorY, panel.name, textStyle({ ...typeRole.rowTitle, size: nameSize }, surface.ink.hex))
    .setOrigin(0, 0)
    .setWordWrapWidth(textWidth)
    .setMaxLines(placement.mode === "rail" ? 2 : 1);
  fitText(nameText, textWidth, nameSize);
  cursorY += nameText.height + 3;

  if (placement.mode === "rail" && panel.typeLine) {
    const typeText = scene.add
      .text(textX, cursorY, panel.typeLine, textStyle(typeRole.label, surface.ink.hex, ink.secondary))
      .setOrigin(0, 0)
      .setWordWrapWidth(textWidth)
      .setMaxLines(1);
    cursorY += typeText.height + 4;
  }

  if (panel.abilityLine) {
    const abilityText = scene.add
      .text(textX, cursorY, panel.abilityLine, textStyle(typeRole.emphasis, surface.ink.hex))
      .setOrigin(0, 0)
      .setWordWrapWidth(textWidth)
      .setMaxLines(placement.mode === "rail" ? 2 : 1);
    cursorY += abilityText.height + 4;
  }

  const rulesBottom = textY + textHeight;
  if (cursorY >= rulesBottom) return false;

  const lineHeight = typeRole.body.size * typeRole.body.lineHeight;
  const room = Math.max(0, Math.floor((rulesBottom - cursorY) / lineHeight));
  // The compact strip keeps the design's table cap as its floor; the rail has the sheet's whole height.
  const lines = placement.mode === "strip" ? Math.max(RULES_TEXT_TABLE_LINES, room) : room;
  if (lines <= 0) return false;
  const color = placement.mode === "strip" ? ink.secondary : undefined;
  const rules = scene.add
    .text(textX, cursorY, panel.rulesText, textStyle(typeRole.body, surface.ink.hex, color))
    .setOrigin(0, 0)
    .setWordWrapWidth(textWidth);
  // Never clipped without a way to read the rest: when the text outgrows its room, the last line becomes a pointer
  // at the card (tapping or holding the art opens Inspect).
  const whole = rules.getWrappedText(panel.rulesText).length <= lines;
  if (!whole) {
    const shown = Math.max(1, lines - 1);
    rules.setMaxLines(shown);
    if (onInspect) {
      label(
        scene,
        textX,
        cursorY + shown * lineHeight + 2,
        t("choice.sourcePanel.tapToReadAll"),
        typeRole.label,
        surface.ink.hex,
        ink.label,
      );
    }
  }
  return whole;
}

const LINE_ART_HEIGHT = COMPACT_SOURCE_HEIGHT - 8;
const LINE_ART_WIDTH = Math.round(LINE_ART_HEIGHT * 0.72);
const LINE_NAME = { ...typeRole.rowTitle, size: 13 };

/** Where the compact asking card's name and text start, and how wide the text under the name runs. */
const lineColumn = (rect: Rect): { x: number; width: number } => {
  const x = rect.x + 6 + LINE_ART_WIDTH + 8;
  return { x, width: rect.x + rect.width - 8 - x };
};

function lineProbe(scene: Phaser.Scene, width: number): Phaser.GameObjects.Text {
  return scene.add.text(0, 0, "", textStyle(typeRole.body, surface.ink.hex)).setWordWrapWidth(width);
}

/** The height the compact asking card needs to show all its text. */
export function sourceCardLineHeight(scene: Phaser.Scene, rect: Rect, panel: ChoiceSourcePanel): number {
  const name = scene.add.text(0, 0, panel.name, textStyle(LINE_NAME, surface.ink.hex));
  const probe = lineProbe(scene, lineColumn(rect).width).setText(panel.rulesText);
  const height = Math.ceil(name.height + probe.height) + 10;
  name.destroy();
  probe.destroy();
  return Math.max(COMPACT_SOURCE_HEIGHT, height);
}

/**
 * The asking card for a dock with no room for the strip: picture, name, as much of its text as `rect` holds (the part
 * that asks first, see `askingText`), tap to read.
 */
export function drawSourceCardLine(
  scene: Phaser.Scene,
  rect: Rect,
  panel: ChoiceSourcePanel,
  onInspect: () => void,
  actionStem: string | null,
): void {
  paintPanel(scene.add.graphics(), rect, "card", "rest");
  const art: Rect = { x: rect.x + 6, y: rect.y + 4, width: LINE_ART_WIDTH, height: LINE_ART_HEIGHT };
  drawArt(scene, cardArt(scene).request(scene, panel.art), art, { fit: "contain" });
  const read = label(
    scene,
    rect.x + rect.width - 8,
    rect.y + 6,
    t("choice.words.read"),
    typeRole.label,
    surface.ink.hex,
    ink.label,
  ).setOrigin(1, 0);
  const column = lineColumn(rect);
  const name = scene.add.text(column.x, rect.y + 5, panel.name, textStyle(LINE_NAME, surface.ink.hex));
  fitText(name, Math.max(0, read.x - read.width - 8 - column.x), 13);
  const top = rect.y + 5 + name.height + 1;
  const probe = lineProbe(scene, column.width);
  const oneLine = probe.setText("Ag").height;
  const twoLines = probe.setText("Ag\nAg").height;
  const step = twoLines - oneLine;
  const maxLines = Math.max(1, 1 + Math.floor((rect.y + rect.height - 3 - top - oneLine) / step));
  const words = askingText(panel.rulesText, maxLines, (text) => probe.getWrappedText(text).length, actionStem);
  probe.destroy();
  scene.add
    .text(column.x, top, words, textStyle(typeRole.body, surface.ink.hex, ink.secondary))
    .setWordWrapWidth(column.width)
    .setMaxLines(maxLines);
  const zone = scene.add
    .zone(rect.x, rect.y, rect.width, rect.height)
    .setOrigin(0, 0)
    .setInteractive({ useHandCursor: true });
  bindHoldTarget(scene, zone, { key: `source:${panel.instanceId}`, onTap: onInspect, onInspect });
  const artZone = scene.add
    .zone(art.x, art.y, art.width, art.height)
    .setOrigin(0, 0)
    .setInteractive({ useHandCursor: true });
  bindHoldTarget(scene, artZone, { key: `source-art:${panel.instanceId}`, onTap: onInspect, onInspect });
  if (panel.otherSide) noteHoverCardId(scene, panel.otherSide.cardId, art, false, panel.otherSide.face);
  else noteHoverCard(scene, panel.instanceId, art);
}

/**
 * The strip height a card's source panel needs to show its whole rules text, between `minHeight` and `maxHeight`: the
 * setup screen's decisions quote the card that asks in full (issue #1677). Past `maxHeight` the panel's own "Tap the
 * card to read it all" line stands.
 */
export function cardStripHeight(
  scene: Phaser.Scene,
  panel: ChoiceSourcePanel,
  stripWidth: number,
  minHeight: number,
  maxHeight: number,
): number {
  // The name and ability lines are one line each at any strip height.
  const oneLine = (spec: TypeSpec): number => {
    const probe = scene.add.text(0, 0, "Ag", textStyle(spec, surface.ink.hex));
    const measured = probe.height;
    probe.destroy();
    return measured;
  };
  const name = oneLine({ ...typeRole.rowTitle, size: 13 }) + 3;
  const ability = panel.abilityLine ? oneLine(typeRole.emphasis) + 4 : 0;
  const probe = scene.add.text(0, 0, "", textStyle(typeRole.body, surface.ink.hex));
  let fits = Math.max(minHeight, maxHeight);
  for (let height = minHeight; height < maxHeight; height += 8) {
    // A taller strip has a wider thumbnail, so the text wraps in a narrower column: measured at each height.
    const { text } = sourceStripPlacement({ x: 0, y: 0, width: stripWidth, height });
    // Counted in the panel's own line height, which is what `drawSourceCardPanel` divides its room by.
    const lines =
      probe.setWordWrapWidth(text.width).getWrappedText(panel.rulesText).length *
      typeRole.body.size *
      typeRole.body.lineHeight;
    if (name + ability + lines <= text.height) {
      fits = height;
      break;
    }
  }
  probe.destroy();
  return fits;
}

const INSTRUCTION_PAD_RAIL = 12;
const INSTRUCTION_PAD_STRIP = 8;

/**
 * The strip height (phone) a text-only source panel needs to show its whole rule: the printed text is never cut, so the
 * sheet gives the strip as much height as the wrapped text takes (`drawInstructionSourcePanel`'s strip case). Never
 * less than `minHeight`, the room a card strip gets.
 */
export function instructionStripHeight(
  scene: Phaser.Scene,
  instruction: SetupInstructionSource,
  stripWidth: number,
  minHeight: number,
): number {
  const textWidth = Math.max(1, stripWidth - INSTRUCTION_PAD_STRIP * 2);
  const copy = instruction.kind === "campaign" ? setupCallCopyFor(instruction.instructionId) : null;
  const measure = (text: string, spec: TypeSpec, size?: number): number => {
    const probe = scene.add
      .text(0, 0, text, textStyle(size ? { ...spec, size } : spec, surface.ink.hex))
      .setWordWrapWidth(textWidth);
    const height = probe.height;
    probe.destroy();
    return height;
  };
  const header = measure(instructionHeaderName(instruction), typeRole.rowTitle, 13);
  const citation = measure(instruction.citation, typeRole.label);
  const body = measure(copy ? copy.explain : instruction.text, typeRole.body);
  const total = INSTRUCTION_PAD_STRIP * 2 + 13 + header + 3 + citation + 4 + body;
  return Math.max(minHeight, Math.ceil(total));
}

/**
 * A pending choice's source panel when there is no card to show — a setup instruction instead (MC27 p. 22's
 * reputation node 9: "Setup: In player order, each player must search…", `view/choice-source.ts`'s
 * `choiceInstructionOf`). Same outer frame and placement as `drawSourceCardPanel`, but text-only throughout: no
 * art slot to reserve, so the whole placement (minus its own padding) is the text column.
 */
export function drawInstructionSourcePanel(
  scene: Phaser.Scene,
  placement: SourcePanelPlacement,
  instruction: SetupInstructionSource,
): void {
  const outer = placement.mode === "rail" ? placement.rail : placement.strip;
  if (outer.width <= 0 || outer.height <= 0) return;

  const g = scene.add.graphics();
  paintPanel(g, outer, "card", "rest");

  const pad = placement.mode === "rail" ? INSTRUCTION_PAD_RAIL : INSTRUCTION_PAD_STRIP;
  const textX = outer.x + pad;
  const textY = outer.y + pad;
  const textWidth = Math.max(0, outer.width - pad * 2);
  const textHeight = Math.max(0, outer.height - pad * 2);
  if (textWidth <= 0 || textHeight <= 0) return;

  label(scene, textX, textY, "SOURCE", typeRole.label, surface.ink.hex, ink.label);
  let cursorY = textY + 13;

  const headerSize = placement.mode === "rail" ? 15 : 13;
  const headerText = scene.add
    .text(
      textX,
      cursorY,
      instructionHeaderName(instruction),
      textStyle({ ...typeRole.rowTitle, size: headerSize }, surface.ink.hex),
    )
    .setOrigin(0, 0)
    .setWordWrapWidth(textWidth)
    .setMaxLines(2);
  fitText(headerText, textWidth, headerSize);
  cursorY += headerText.height + 3;

  const citationText = scene.add
    .text(textX, cursorY, instruction.citation, textStyle(typeRole.label, surface.ink.hex, ink.secondary))
    .setOrigin(0, 0)
    .setWordWrapWidth(textWidth)
    .setMaxLines(1);
  cursorY += citationText.height + 4;

  const bottom = textY + textHeight;
  if (cursorY >= bottom) return;

  // A box's own plain-words line about the question (`campaign/story.ts`'s `setupCalls`), above the printed rule.
  const copy = instruction.kind === "campaign" ? setupCallCopyFor(instruction.instructionId) : null;
  if (copy && placement.mode === "rail") {
    const explain = scene.add
      .text(textX, cursorY, copy.explain, textStyle(typeRole.emphasis, surface.ink.hex))
      .setOrigin(0, 0)
      .setWordWrapWidth(textWidth);
    cursorY += explain.height + 8;
    label(scene, textX, cursorY, "THE RULE", typeRole.label, surface.ink.hex, ink.label);
    cursorY += 13;
  }

  if (placement.mode === "strip") {
    // The compact strip: the whole rule, wrapped. The sheet sized this strip to it (`instructionStripHeight`), so
    // nothing is cut mid-sentence; a card's rules text has Inspect one tap away, a setup instruction has no card.
    scene.add
      .text(
        textX,
        cursorY,
        copy ? copy.explain : instruction.text,
        textStyle(typeRole.body, surface.ink.hex, ink.secondary),
      )
      .setOrigin(0, 0)
      .setWordWrapWidth(textWidth);
    return;
  }

  const lineHeight = typeRole.body.size * typeRole.body.lineHeight;
  const linesFit = Math.max(0, Math.floor((bottom - cursorY) / lineHeight));
  if (linesFit > 0) {
    scene.add
      .text(textX, cursorY, instruction.text, textStyle(typeRole.body, surface.ink.hex))
      .setOrigin(0, 0)
      .setWordWrapWidth(textWidth)
      .setMaxLines(linesFit);
  }
}
