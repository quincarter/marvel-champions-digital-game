/**
 * The pieces of setup that both presentations of it draw: the checklist, a seat's plate, a hand of backs, the revealed
 * setup card and the setup log. Plain drawing into a scene; who may press what is the caller's (`setup-deal.ts`,
 * `setup-table/`).
 */

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { CARD_BACKS } from "../art/art-source.js";
import { drawArt, type CardArt } from "../art/card-art.js";
import { t } from "../i18n/translate.js";
import { accent, ink, signal, statHue, surface, typeRole, type TypeSpec } from "../tokens.js";
import { noteHoverCard } from "../ui/card-hover-preview.js";
import { fillCardShape, strokeCardShape } from "../ui/card-frame.js";
import { textStyle } from "../ui/theme.js";
import { dashedRect, fitText, label, paintPanel } from "../ui/widgets.js";
import { cardRow, type Rect } from "../view/layout.js";
import type { LogLine } from "../view/log-lines.js";
import { CHECKLIST_HEIGHT, type SetupWalkthroughLayout } from "../view/setup-walkthrough-layout.js";
import type { SetupSeatStatus, SetupWalkthroughView } from "../view/setup-walkthrough.js";
import { addTapTarget } from "./board/tap-target.js";

/**
 * The checklist's state matrix (fidelity pass): a green-outlined dark wash for a done step ("done fill"/"done
 * stroke" sampled off D06's own chips — the stroke lands exactly on `signal.heal`), solid Hero Red for the one in
 * progress, a dim paper-on-ink outline for what's still ahead.
 */
const CHIP_SKIN: Readonly<
  Record<
    "done" | "current" | "pending",
    {
      readonly fill: number;
      readonly fillAlpha: number;
      readonly stroke: number;
      readonly strokeAlpha: number;
      readonly text: number;
      readonly textAlpha: number;
    }
  >
> = {
  done: {
    fill: 0x1c281c,
    fillAlpha: 1,
    stroke: signal.heal.hex,
    strokeAlpha: 1,
    text: surface.paper.hex,
    textAlpha: 1,
  },
  current: {
    fill: accent.heroRed.hex,
    fillAlpha: 1,
    stroke: accent.heroRed.hex,
    strokeAlpha: 1,
    text: surface.paper.hex,
    textAlpha: 1,
  },
  pending: {
    fill: surface.ink.hex,
    fillAlpha: 1,
    stroke: surface.paper.hex,
    strokeAlpha: 0.3,
    text: surface.paper.hex,
    textAlpha: ink.label,
  },
};
const CHIP_TYPE: TypeSpec = { ...typeRole.label, size: 10 };

/** A color for a seat's monogram square, cycling by seat index. Never Hero Red: that's the screen's one action color. */
const MONOGRAM_PALETTE: readonly number[] = [statHue.thw.hex, statHue.def.hex, statHue.sch.hex, statHue.rec.hex];
const OTHER_SEAT_SLOT_WIDTH = 16;
const OTHER_SEAT_SLOT_HEIGHT = 22;

/** `rows` is `wrapChipsToRows`' own split of the checklist's five labels, at the actual viewport width (`SetupDealScene#draw`) — a narrow phone gets two rows instead of five truncated chips. */
export function drawChecklist(
  scene: Phaser.Scene,
  layout: Pick<SetupWalkthroughLayout, "checklist">,
  rows: readonly (readonly {
    readonly id: string;
    readonly text: string;
    readonly item: { readonly state: "done" | "current" | "pending"; readonly label: string };
  }[])[],
): void {
  // Phone landscape drops the strip (#1371): the step caption in the header says the same thing in one line.
  if (layout.checklist.height <= 0) return;
  rows.forEach((row, rowIndex) => {
    const rowY = layout.checklist.y + rowIndex * (CHECKLIST_HEIGHT + 6);
    const cellWidth = (layout.checklist.width - (row.length - 1) * 8) / row.length;
    row.forEach((cell, index) => {
      const item = cell.item;
      const rect: Rect = {
        x: layout.checklist.x + index * (cellWidth + 8),
        y: rowY,
        width: cellWidth,
        height: CHECKLIST_HEIGHT,
      };
      const skin = CHIP_SKIN[item.state];
      const g = scene.add.graphics();
      g.fillStyle(skin.fill, skin.fillAlpha).fillRect(rect.x, rect.y, rect.width, rect.height);
      g.lineStyle(2, skin.stroke, skin.strokeAlpha).strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
      const prefix = item.state === "done" ? "✓ " : item.state === "current" ? "▸ " : "";
      const text = scene.add
        .text(rect.x + 10, rect.y + rect.height / 2, `${prefix}${item.label}`, {
          ...textStyle(CHIP_TYPE, skin.text, skin.textAlpha),
          fontStyle: "800",
        })
        .setOrigin(0, 0.5);
      fitText(text, rect.width - 18, CHIP_TYPE.size);
    });
  });
}

/** A hand that is not this device's to read: card backs and their count, nothing to hover, tap or inspect (#887). */
export function drawBacks(scene: Phaser.Scene, art: CardArt, rect: Rect, count: number): void {
  const key = art.request(scene, CARD_BACKS.player);
  for (const slot of cardRow(rect, count, { maxHeight: rect.height })) {
    const g = scene.add.graphics();
    fillCardShape(g.fillStyle(surface.ink.hex, 1), slot, 1);
    fillCardShape(g.fillStyle(surface.parchment.hex, 1), slot);
    drawArt(scene, key, slot, { fit: "cover" });
    strokeCardShape(g.lineStyle(1, surface.paper.hex, 0.9), slot, 0.5);
  }
}

/** "She-Hulk" → "SH", "Ms. Marvel" → "MM", "Captain Marvel" → "CM": first letter of each of the first two words, or the first two letters of one. */
function initialsOf(name: string): string {
  // "Spider-Man (Peter Parker)" is initialled by the hero name alone.
  const words = name
    .replace(/\(.*\)/, "")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) return (words[0]!.charAt(0) + words[1]!.charAt(0)).toUpperCase();
  return (
    name
      .replace(/[^A-Za-z]/g, "")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

/** A compact seat card: a colored monogram square, the seat's name, its status, and a row of facedown hand slots (dashed red for however many were just redrawn). */
export function drawOtherSeatCard(scene: Phaser.Scene, rect: Rect, seat: SetupSeatStatus, cardScale: number): void {
  const g = scene.add.graphics();
  paintPanel(g, rect, "onInk", "rest");

  const monoSize = Math.min(28, rect.height - 16);
  const monoRect: Rect = { x: rect.x + 8, y: rect.y + 8, width: monoSize, height: monoSize };
  const monoColor = MONOGRAM_PALETTE[Math.abs(hashOf(seat.playerId as unknown as string)) % MONOGRAM_PALETTE.length]!;
  const monoG = scene.add.graphics();
  monoG.fillStyle(monoColor, 1).fillRect(monoRect.x, monoRect.y, monoRect.width, monoRect.height);
  monoG.lineStyle(1.5, surface.ink.hex, 1).strokeRect(monoRect.x, monoRect.y, monoRect.width, monoRect.height);
  scene.add
    .text(
      monoRect.x + monoRect.width / 2,
      monoRect.y + monoRect.height / 2,
      initialsOf(seat.name),
      textStyle({ ...typeRole.rowTitle, size: 11 }, surface.paper.hex),
    )
    .setOrigin(0.5);

  const textLeft = monoRect.x + monoRect.width + 8;
  scene.add.text(textLeft, rect.y + 8, seat.name, textStyle(typeRole.rowTitle, surface.paper.hex)).setMaxLines(1);
  label(
    scene,
    textLeft,
    rect.y + 8 + 16,
    seat.statusLabel.toUpperCase(),
    typeRole.label,
    surface.paper.hex,
    seat.state === "waiting" ? ink.secondary : 1,
  );

  const scale = rect.height > 96 ? cardScale : 1;
  const slotsTop = monoRect.y + monoRect.height + 10;
  const count = Math.max(0, seat.handSize);
  const gap = 3;
  const available = rect.width - 16;
  const slotWidth =
    count > 0
      ? Math.max(9, Math.min(OTHER_SEAT_SLOT_WIDTH * scale, (available - gap * (count - 1)) / count))
      : OTHER_SEAT_SLOT_WIDTH * scale;
  const slotHeight = Math.min(OTHER_SEAT_SLOT_HEIGHT * scale, rect.y + rect.height - slotsTop - 4);
  if (slotHeight > 8) {
    const redrawn = seat.state === "mulliganed" ? (seat.mulliganedCount ?? 0) : 0;
    for (let i = 0; i < count; i++) {
      const sx = rect.x + 8 + i * (slotWidth + gap);
      const isRedrawn = i >= count - redrawn;
      const slotRect: Rect = { x: sx, y: slotsTop, width: slotWidth, height: slotHeight };
      if (isRedrawn) {
        dashedRect(scene.add.graphics(), slotRect, 1.5);
        scene.add
          .graphics()
          .lineStyle(1.5, accent.heroRed.hex, 1)
          .strokeRect(slotRect.x, slotRect.y, slotRect.width, slotRect.height);
      } else {
        const slotG = scene.add.graphics();
        slotG.fillStyle(surface.void.hex, 1).fillRect(slotRect.x, slotRect.y, slotRect.width, slotRect.height);
        slotG.lineStyle(1, surface.paper.hex, 0.3).strokeRect(slotRect.x, slotRect.y, slotRect.width, slotRect.height);
      }
    }
  }
}

/** "SETUP CARD REVEALED": the last encounter card setup turned up, which a press opens. */
export function drawRevealedCard(
  scene: Phaser.Scene,
  art: CardArt,
  rect: Rect,
  view: SetupWalkthroughView,
  options: { readonly cardScale: number; readonly inspect: (id: InstanceId) => void },
): void {
  const g = scene.add.graphics();
  paintPanel(g, rect, "card", "rest");
  label(scene, rect.x + 10, rect.y + 8, t("setupScreen.revealedCaption"), typeRole.label, accent.heroRed.hex, 1);

  if (!view.revealedCard) {
    scene.add
      .text(
        rect.x + 10,
        rect.y + 8 + 16,
        t("setupScreen.noneRevealed"),
        textStyle(typeRole.body, surface.ink.hex, ink.secondary),
      )
      .setWordWrapWidth(rect.width - 20);
    return;
  }
  const card = view.revealedCard;
  noteHoverCard(scene, card.instanceId, rect);
  const nameY = rect.y + 8 + 16;
  const name = scene.add.text(rect.x + 10, nameY, card.name, textStyle(typeRole.barTitle, surface.ink.hex));
  fitText(name, rect.width - 20, typeRole.barTitle.size);
  let y = nameY + name.height + 4;
  const artHeight = Math.min((rect.y + rect.height - y) * 0.5, 90 * options.cardScale);
  if (artHeight > 30) {
    const artRect: Rect = { x: rect.x + 10, y, width: rect.width - 20, height: artHeight };
    const key = art.request(scene, card.art);
    if (!drawArt(scene, key, artRect, { fit: "contain" })) {
      const ground = scene.add.graphics();
      fillCardShape(ground.fillStyle(surface.parchment.hex, 1), artRect);
    }
    y = artRect.y + artRect.height + 6;
  }
  const rulesHeight = Math.max(0, rect.y + rect.height - y - 8);
  if (rulesHeight > 14) {
    scene.add
      .text(rect.x + 10, y, card.rulesText, textStyle(typeRole.body, surface.ink.hex, ink.secondary))
      .setWordWrapWidth(rect.width - 20)
      .setMaxLines(Math.max(1, Math.floor(rulesHeight / 15)));
  }
  addTapTarget(scene, rect, {
    onTap: () => options.inspect(card.instanceId),
    onInspect: () => options.inspect(card.instanceId),
  });
}

/** "SETUP LOG": an ink panel with a light outline and paper-toned lines — never `LogPanel`'s parchment rail, which is built for the Board's own paper-toned frame. */
export function drawSetupLog(scene: Phaser.Scene, rect: Rect, lines: readonly LogLine[]): void {
  const g = scene.add.graphics();
  g.lineStyle(1, surface.paper.hex, 0.25).strokeRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1);
  const header = scene.add.text(
    rect.x + 10,
    rect.y + 8,
    t("setupScreen.log"),
    textStyle(typeRole.barTitle, surface.paper.hex),
  );
  fitText(header, rect.width - 20, typeRole.barTitle.size);

  const top = rect.y + 8 + header.height + 6;
  const bottom = rect.y + rect.height - 8;
  const lineGap = 6;
  let y = top;
  let shown = 0;
  for (const line of lines) {
    const text = scene.add
      .text(rect.x + 10, y, line.text, textStyle(typeRole.body, surface.paper.hex, ink.secondary))
      .setWordWrapWidth(rect.width - 20);
    if (y + text.height > bottom) {
      text.destroy();
      break;
    }
    y += text.height + lineGap;
    shown += 1;
  }
  const hidden = lines.length - shown;
  if (hidden > 0 && y < bottom) {
    label(scene, rect.x + 10, y, t("setupScreen.more", { count: hidden }), typeRole.label, surface.paper.hex, ink.meta);
  }
}

/** A small, stable string hash for picking a monogram color deterministically from a player id — never `Math.random`, so a seat's color doesn't change between redraws. */
function hashOf(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) | 0;
  return hash;
}
