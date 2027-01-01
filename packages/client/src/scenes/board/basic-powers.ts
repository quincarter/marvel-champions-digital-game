/**
 * The basic powers in a rect of their own (`BoardLayout.basics`), as starbursts with Change form under them. The numbers
 * are information and always drawn; the controls only while this seat could press one.
 */

import Phaser from "phaser";
import { addStatIcon, burstIcon, numberIcon } from "../../art/stat-icons/stat-icons.js";
import type { StatIconFrame } from "../../art/stat-icons/frames.js";
import { appSession } from "../../session.js";
import { t } from "../../i18n/translate.js";
import { ink, statHue, status, surface, typeRole } from "../../tokens.js";
import { cssOf, textStyle } from "../../ui/theme.js";
import { fitText, fitTight, fitWrapped, hatchRect, starPoints } from "../../ui/widgets.js";
import type { BoardModel, StatTile } from "../../view/board-model.js";
import { basicPowersLayout, burstPoints, powersSayStats, type PowerCell } from "../../view/basic-powers-layout.js";
import { powersShown, shortPowerWord } from "../../view/basic-powers.js";
import { cardName } from "../../view/names-shown.js";
import { rectsOverlap, type Rect, type TableSide } from "../../view/layout.js";
import { sideNoteRoom } from "../../view/side-panel-layout.js";
import type { BoardDrawContext } from "./context.js";
import { addTapTarget } from "./tap-target.js";
import { skewPath } from "./loose/comic-bar.js";
import { statIconsHere } from "./printed-stats.js";
import { drawBasicButton, uprightHandheld, type BasicFace } from "./basic-button.js";

const BURST_HUE = { thwart: statHue.thw, attack: statHue.atk, recover: statHue.rec, defend: statHue.def } as const;
const BURST_STAT = { thwart: "thw", attack: "atk", recover: "rec", defend: "def" } as const;
/** How much wider than the drawn starburst the printed one is, for the same height. */
const PICTURED = 1.22;
/** What the block shows on this draw. */
function powersNow(ctx: BoardDrawContext, model: BoardModel) {
  const { offTurnSeat, peekSeat, game } = appSession().store.state;
  return powersShown({
    stats: model.me.stats,
    identityExhausted: model.me.exhausted,
    allies: model.myPlayArea,
    actors: ctx.controller.basicActors(),
    ...(ctx.marks ? { basics: ctx.marks.basics } : {}),
    replay: Boolean(ctx.replay),
    held: Boolean(ctx.actionsHeld),
    choicePending: Boolean(game?.pendingChoice),
    otherSeat: offTurnSeat !== null || peekSeat !== null,
    out: Boolean(model.meOut),
  });
}

/**
 * Whether the hero's side may leave his stats to the powers on the ground (`powersSayStats`). A low table has no room
 * for his card, so while an ally has the block (#1827) his side says them after all: those numbers are the ally's. A
 * full-height table's card prints them, and nothing there moves. Asked before the side is drawn, which is why this
 * works the block out itself.
 */
export const heroStatsElsewhere = (
  ctx: BoardDrawContext,
  model: BoardModel,
  layout: Parameters<typeof powersSayStats>[0],
  asking: boolean,
): boolean => powersSayStats(layout, asking) && !(layout.lowTable === true && powersNow(ctx, model).ally !== null);

/** The letters printed on the card for each. */
const LETTERS = { thwart: "THW", attack: "ATK", recover: "REC", defend: "DEF" } as const;

export function drawBasicPowers(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  /** The hero's side, where the powers stand at the foot of one: just over them is the health bar. */
  side?: TableSide,
): void {
  const { scene } = ctx;
  // An open mode's prompt box lies over them on a table that gives it their row (`BoardLayout.prompt`).
  if (ctx.frame.promptBox && rectsOverlap(ctx.frame.promptBox, rect)) return;
  const { game } = appSession().store.state;
  const { live, powers, ally } = powersNow(ctx, model);
  // Along the foot of an upright phone they are blocks of colour, as easy to hit as the buttons beside them.
  const { cells, flip, row, plate } = basicPowersLayout(
    rect,
    powers.map((power) => power.key),
    side !== undefined && powersSayStats({ basics: rect, lowTable: ctx.lowTable }),
    ally !== null,
  );
  ctx.frame.powersAlly = ally?.instanceId ?? null;

  const blocks = row && uprightHandheld(ctx);
  // The Canvas renderer cannot tint the paper edge of a chosen picture.
  const pictured = !blocks && scene.sys.renderer.type === Phaser.WEBGL && statIconsHere(ctx);
  const written = ctx.frame.sideStackTops.get(model.me.instanceId);
  const whyRoom = side && written !== undefined ? sideNoteRoom(side, written) : undefined;

  /** Keeps what `draw` puts up as one piece, which a change of form makes jump (`loose/motion-special.ts`). */
  const piece = (rect: Rect, draw: () => void): void => {
    const under = scene.children.list.length;
    draw();
    ctx.frame.powerArt.push({ rect, objects: scene.children.list.slice(under) });
  };

  if (ally && plate) {
    piece(plate, () => drawNamePlate(scene, plate, game ? cardName(game, ally.instanceId) : ally.name));
    // The name opens that ally's card. Its own zone, outside the piece: a change of form does not move it.
    const open = (): void => ctx.inspect(ally.instanceId);
    addTapTarget(scene, plate, { onTap: open, onInspect: open });
  }
  for (const cell of cells) piece(cell.rect, () => drawCell(cell));
  if (live)
    piece(flip, () =>
      drawBasicButton(ctx, model, "changeForm", { cell: flip, home: rect, whyRoom, stacked: row, brief: row }),
    );

  function drawCell(cell: PowerCell): void {
    const stat = powers.find((power) => power.key === cell.key)?.stat;
    // An ally's numbers are not registered: what flashes a changed stat aims at the ally's own card.
    if (stat && !ally) ctx.frame.statRects.set(`${model.me.instanceId}:${stat.label}`, squareOf(cell));
    if (live && cell.key !== "defend") {
      drawBasicButton(ctx, model, cell.key, {
        cell: cell.rect,
        home: rect,
        whyRoom,
        stacked: false,
        paint: (face) => drawPowerBurst(scene, cell, stat, face, blocks, pictured),
        ...(ally && (cell.key === "attack" || cell.key === "thwart")
          ? {
              ally: {
                disabledActions: ally.disabledActions,
                reason: ctx.controller.basicRefusalFor(cell.key, ally.instanceId),
              },
            }
          : {}),
      });
      return;
    }
    // A number only, hatched in the status hue when a status takes it away, as a wide panel's stat is.
    const cancelled = cell.key === "attack" || cell.key === "thwart" ? cell.key : null;
    drawPowerBurst(
      scene,
      cell,
      stat,
      {
        word: t(`board.action.${cell.key}`),
        // DEF is never pressed: beside live controls it reads as one that is not; alone, the numbers read at full.
        faded: live,
        stamp:
          cancelled && (ally ?? model.me).disabledActions.includes(cancelled)
            ? status[cancelled === "attack" ? "stunned" : "confused"].hex
            : null,
      },
      blocks,
      pictured,
    );
  }
}

/**
 * Whose numbers follow, when they are an ally's and not the identity's (#1827): the card type over the name, on paper
 * with a band of ink, so it differs from the identity's block by more than color.
 */
function drawNamePlate(scene: Phaser.Scene, rect: Rect, name: string): void {
  const g = scene.add.graphics();
  g.fillStyle(surface.paper.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  const band = Math.min(16, Math.round(rect.height * 0.34));
  g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, band);
  g.lineStyle(2, surface.paper.hex, 1).strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
  const kind = scene.add
    .text(
      rect.x + rect.width / 2,
      rect.y + band / 2,
      t("cardType.ally").toUpperCase(),
      textStyle(typeRole.label, surface.paper.hex),
    )
    .setOrigin(0.5);
  fitText(kind, rect.width - 6, typeRole.label.size);
  const said = scene.add
    .text(rect.x + rect.width / 2, rect.y + band + (rect.height - band) / 2, name, {
      ...textStyle(typeRole.rowTitle, surface.ink.hex),
      align: "center",
    })
    .setOrigin(0.5);
  fitWrapped(said, rect.width - 8, rect.height - band >= 30 ? 2 : 1, typeRole.rowTitle.size);
}

const squareOf = ({ burst: { cx, cy, radius } }: PowerCell): Rect => ({
  x: cx - radius,
  y: cy - radius,
  width: radius * 2,
  height: radius * 2,
});

type Shown =
  | BasicFace
  | {
      readonly word: string;
      /** A number only, drawn faded or at full strength. */
      readonly faded: boolean;
      /** A status hue hatched over the burst itself. */
      readonly stamp: number | null;
    };

/**
 * The starburst with the stat in it, the word under it, and every mark a panel puts on that stat: its bonus and its
 * printed star (#766). Returns the redraw for the pointer arriving or leaving.
 */
function drawPowerBurst(
  scene: Phaser.Scene,
  cell: PowerCell,
  stat: StatTile | undefined,
  shown: Shown,
  block: boolean,
  /** The burst and number as the cards print them (`art/stat-icons`). */
  pictured: boolean,
): (over: boolean) => void {
  const { cx, cy, radius } = cell.burst;
  const face = "faded" in shown ? null : shown;
  const enabled = face?.button?.enabled ?? false;
  const selected = face?.selected ?? false;
  const faded = "faded" in shown ? shown.faded : !enabled && !selected;
  const alpha = faded ? ink.disabled : 1;
  const { x, y, width, height } = cell.rect;
  const corners = [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
  const points = (block ? corners : burstPoints(cx, cy, radius)).map(
    (point) => new Phaser.Math.Vector2(point.x, point.y),
  );
  const g = scene.add.graphics();
  const iconWidth = Math.min(cell.rect.width, radius * 2 * PICTURED);
  const picture = (frame: StatIconFrame, grown = 1): Phaser.GameObjects.Image => {
    const image = addStatIcon(scene, frame).setOrigin(0.5).setPosition(cx, cy).setAlpha(alpha);
    return image.setScale((iconWidth / image.width) * grown);
  };
  const burst = burstIcon(BURST_STAT[cell.key]);
  // Behind the picture, which has a white edge and an ink one of its own: another paper edge round both.
  const edge = pictured ? picture(burst).setTint(surface.paperOnInk.hex).setTintMode(Phaser.TintModes.FILL) : null;
  if (pictured) picture(burst);
  const paint = (over: boolean): void => {
    if (edge) {
      edge.setVisible(selected || (over && enabled));
      edge.setScale((iconWidth / edge.width) * (selected ? 1.2 : 1.1)).setAlpha(1);
      return;
    }
    g.clear();
    g.fillStyle(BURST_HUE[cell.key].hex, alpha).fillPoints(points, true);
    g.lineStyle(2, surface.ink.hex, alpha).strokePoints(points, true, true);
    // A paper edge says "chosen" or "under the pointer" without leaning on a color.
    if (selected || (over && enabled)) {
      g.lineStyle(selected ? 4 : 2, surface.paperOnInk.hex, 1).strokePoints(points, true, true);
    }
  };
  paint(false);
  const outline = cssOf(surface.inkOnHue.hex, 1);
  if (face && face.hatch !== null) {
    const { rect } = cell;
    const hatched = scene.add.graphics();
    hatchRect(hatched, rect, face.hatch, 0.55, 10, 4);
    hatched.lineStyle(3, face.hatch, 1).strokeRect(rect.x + 1.5, rect.y + 1.5, rect.width - 3, rect.height - 3);
  }
  if ("stamp" in shown && shown.stamp !== null) {
    const half = radius * 0.7;
    hatchRect(
      scene.add.graphics(),
      { x: cx - half, y: cy - half, width: half * 2, height: half * 2 },
      shown.stamp,
      0.85,
    );
  }
  const bonus = stat?.bonus ?? 0;
  const numbered = pictured ? numberIcon(stat?.value ?? "—", (stat?.star ?? false) && bonus === 0) : null;
  if (numbered) picture(numbered.frame);
  else
    scene.add
      .text(cx, cy, stat?.value ?? "—", textStyle(typeRole.stat, surface.paperOnInk.hex, alpha))
      .setOrigin(0.5)
      .setFontSize(Math.round(radius * (block ? 1.5 : 1)))
      .setStroke(outline, 3);
  if (bonus !== 0) {
    scene.add
      .text(
        cx + radius,
        cy - radius * 0.7,
        `${bonus > 0 ? "+" : "−"}${Math.abs(bonus)}`,
        textStyle(typeRole.label, surface.paperOnInk.hex),
      )
      .setOrigin(0.5)
      .setStroke(outline, 3);
  }
  if (stat?.star && !numbered?.star) {
    // Low on the left, clear of the bonus and of the key glyph in the corner above.
    const at = { x: cx - radius * 0.8, y: cy + radius * 0.6 };
    const star = starPoints(Math.max(6, radius * 0.34)).map(
      (point) => new Phaser.Math.Vector2(point.x + at.x, point.y + at.y),
    );
    const mark = scene.add.graphics();
    mark.fillStyle(surface.paper.hex, alpha).fillPoints(star, true);
    mark.lineStyle(1.5, surface.ink.hex, alpha).strokePoints(star, true, true);
  }
  const plate = block ? null : scene.add.graphics();
  const word = scene.add
    .text(cell.word.x, cell.word.y, shown.word, textStyle(typeRole.label, surface.paperOnInk.hex, alpha))
    .setOrigin(0.5)
    .setStroke(outline, 3);
  fitText(word, cell.word.width, typeRole.label.size);
  // A word that would be cut gives way to the letters printed on the card ("INTERVENIR" on a narrow side: THW).
  // An alter-ego's missing THW and ATK have no stat to take them from.
  if (word.text !== shown.word)
    fitTight(
      word.setText(shortPowerWord(shown.word, stat?.label ?? LETTERS[cell.key])),
      cell.word.width,
      typeRole.label.size,
    );
  if (plate) {
    const wide = Math.min(cell.rect.width, word.displayWidth + 12);
    const at = { x: cell.word.x - wide / 2, y: cell.word.y - 8, width: wide, height: 16 };
    skewPath(plate.fillStyle(surface.inkOnHue.hex, 0.9), at, cell.word.y).fillPath();
  }
  return paint;
}
