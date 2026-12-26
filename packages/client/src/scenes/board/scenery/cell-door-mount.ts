/**
 * The board's mount for the cell door (#1682): when a move frees a captive ally, a steel door swings open where the
 * scheme stood and the ally stands in it, one door an ally. It only reads the game and nothing in it takes a press.
 * `view/scenery/cell-door.ts` decides; the door keeps to ground no card or control stands on, and with none (a phone's
 * full tab) it stands small in the title bar's log line.
 */
import type Phaser from "phaser";
import { cardOf, type GameState } from "@mc/engine";
import { artFor, CARD_BACKS } from "../../../art/art-source.js";
import { cardArt, drawArt } from "../../../art/card-art.js";
import { t } from "../../../i18n/translate.js";
import { appSession } from "../../../session.js";
import type { SessionState } from "../../../store/session-store.js";
import { signal, statHue, surface, typeRole } from "../../../tokens.js";
import { fillCardShape } from "../../../ui/card-frame.js";
import { textStyle } from "../../../ui/theme.js";
import { fitText } from "../../../ui/widgets.js";
import { faceOf } from "../../../view/board-model.js";
import { hoverSlotOf, type HoverCardIdRect } from "../../../view/card-hover.js";
import type { Rect } from "../../../view/layout.js";
import { liveLog } from "../../../view/museum-model.js";
import { cardName } from "../../../view/names-shown.js";
import { bareSpot } from "../../../view/scenery/bare-spot.js";
import {
  CELL_SCHEMES,
  DOOR_MS,
  doorCard,
  doorFrame,
  freedAllies,
  STILL_DOOR_MS,
  type FreedAlly,
} from "../../../view/scenery/cell-door.js";
import { oneCommandOn, shownClock } from "../../../view/scenery/step.js";
import { heroName } from "../../../view/scenery/title-card.js";
import { handVisibleHere } from "../../hand-privacy-here.js";
import { SCENES } from "../../keys.js";
import { focusKey } from "../selection.js";
import { tableOf, underSheet } from "./standing-ground.js";
import type { SceneryOverView, TableScenery } from "./table-scenery.js";

const CARD_ASPECT = 0.716;
/** The doorway around the card, and the room left of it for the door to swing into. */
const FRAME = 6;
const HINGE = 0.2;
/** The caption: who is out, over who opened the cell. */
const LINE_HEIGHT = 38;
const LINE_WIDTH = 140;
/** The doorway's margin where the door stands in the title bar's log line. */
const SLOT_FRAME = 3;
/** How far past edge-on the door ends up, as a share of its width. */
const SWUNG = -0.16;

/** The ground a door `card` wide takes, with its line under it or beside it. */
function doorSize(card: number, line: "under" | "beside") {
  const door = card + 2 * FRAME;
  const cell = Math.ceil(card * HINGE) + door;
  const height = Math.ceil(card / CARD_ASPECT) + 2 * FRAME;
  return line === "under"
    ? { width: Math.max(cell, LINE_WIDTH), height: height + 4 + LINE_HEIGHT, card, line }
    : { width: cell + 6 + LINE_WIDTH, height: Math.max(height, LINE_HEIGHT), card, line };
}

/** Best first: a big card over its line, then side by side where the ground is short. */
const SIZES = [
  ...[120, 96].map((card) => doorSize(card, "under")),
  ...[96, 76, 60].map((card) => doorSize(card, "beside")),
  ...[76, 60, 48].map((card) => doorSize(card, "under")),
  ...[44, 34].map((card) => doorSize(card, "beside")),
];

interface Spot {
  readonly rect: Rect;
  readonly inSlot: boolean;
  /** The card's width, the doorway's margin round it, where the line goes and how wide it may be. */
  readonly size: {
    readonly card: number;
    readonly frame: number;
    readonly line: "under" | "beside";
    readonly lineWidth: number;
  };
}

interface Door extends FreedAlly {
  /** How long it has been in sight; 0 until it may open. */
  elapsed: number;
  spot?: { readonly at: string; readonly found: Spot | null };
}

/** On the table where there is bare ground, else small in the log line. */
function spotFor(view: SceneryOverView, table: Rect, stood: Rect, taken: readonly Rect[]): Spot | null {
  const anchor = { x: stood.x + stood.width / 2, y: stood.y + stood.height / 2 };
  const found = bareSpot({ viewport: table, taken, panels: [] }, SIZES, anchor);
  if (found) return { rect: found.rect, inSlot: false, size: { ...found.size, frame: FRAME, lineWidth: LINE_WIDTH } };
  const { slot } = view;
  if (!slot) return null;
  const card = Math.floor((slot.height - 2 * SLOT_FRAME) * CARD_ASPECT);
  const cell = Math.ceil(card * HINGE) + card + 2 * SLOT_FRAME;
  return {
    rect: slot,
    inSlot: true,
    size: { card, frame: SLOT_FRAME, line: "beside", lineWidth: slot.width - cell - 6 },
  };
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The door's leaf, hinged on its left edge at (0, 0): bars the card shows between, in a riveted steel frame. */
function drawLeaf(g: Phaser.GameObjects.Graphics, width: number, height: number): void {
  const edge = Math.max(4, width * 0.08);
  const bar = Math.max(3, width * 0.055);
  const steel = (x: number, y: number, w: number, h: number): void => {
    g.fillStyle(statHue.sch.hex, 1).fillRect(x, y, w, h);
    // The light down one side of each bar.
    const along = h >= w;
    g.fillStyle(surface.paper.hex, 0.45).fillRect(x + 1, y + 1, along ? w * 0.3 : w - 2, along ? h - 2 : h * 0.3);
    g.lineStyle(1.5, surface.void.hex, 1).strokeRect(x, y, w, h);
  };
  for (let at = 1; at <= 4; at++) steel((width * at) / 5 - bar / 2, 0, bar, height);
  steel(0, height * 0.3, width, bar);
  steel(0, height * 0.68, width, bar);
  steel(0, 0, width, edge);
  steel(0, height - edge, width, edge);
  steel(0, 0, edge, height);
  steel(width - edge, 0, edge, height);
  for (const x of [edge / 2, width - edge / 2])
    for (const y of [edge / 2, height - edge / 2]) g.fillStyle(surface.paper.hex, 1).fillCircle(x, y, edge * 0.22);
  // The lock, its plate broken open.
  const lock = Math.max(8, width * 0.2);
  g.fillStyle(signal.caution.hex, 1).fillRect(width - lock - 1, height / 2 - lock / 2, lock, lock);
  g.lineStyle(2, surface.void.hex, 1).strokeRect(width - lock - 1, height / 2 - lock / 2, lock, lock);
  g.fillStyle(surface.void.hex, 1).fillCircle(width - lock / 2 - 1, height / 2 - lock * 0.08, lock * 0.16);
  g.fillRect(width - lock / 2 - 1 - lock * 0.06, height / 2, lock * 0.12, lock * 0.28);
}

export class BoardCellDoorMount implements TableScenery {
  readonly #scene: Phaser.Scene;
  #doors: Door[] = [];
  #version = -1;
  /** Where each cell scheme was last drawn: its door opens there. */
  readonly #stood = new Map<string, Rect>();
  #drawn: {
    readonly ground: Rect;
    readonly hover: ReadonlyMap<string, HoverCardIdRect>;
    readonly face: boolean;
    readonly inSlot: boolean;
    /** Puts the door as far through its turn as `elapsed` says. */
    readonly show: (elapsed: number) => void;
  } | null = null;

  constructor(scene: Phaser.Scene) {
    this.#scene = scene;
  }

  observe(state: SessionState, before: GameState | null): void {
    const { game } = state;
    if (!game) return;
    const forward = oneCommandOn(this.#version, state);
    this.#version = state.version;
    if (!before || !forward) {
      this.#doors = [];
      return;
    }
    for (const freed of freedAllies(before, game, () => liveLog(state))) this.#doors.push({ ...freed, elapsed: 0 });
  }

  /** While a door stands in the log line, where a phone's story line goes too. */
  get opening(): boolean {
    return this.#drawn?.inSlot ?? false;
  }

  /** A door a band was drawn over. */
  get stalled(): boolean {
    return (this.#doors[0]?.elapsed ?? 0) > 0 && this.#drawn === null;
  }

  get keepClear(): Rect | null {
    return this.#drawn?.ground ?? null;
  }

  hoverCards(): ReadonlyMap<string, HoverCardIdRect> {
    return this.#drawn?.hover ?? new Map();
  }

  debug(): { readonly door: Rect | null; readonly face: boolean; readonly waiting: number } {
    return { door: this.keepClear, face: this.#drawn?.face ?? false, waiting: this.#doors.length };
  }

  /** A door opens only on a table in sight and free, so it gives nothing away that is still being told. */
  tick(deltaMs: number, covered: () => boolean, redraw: () => void): void {
    const door = this.#doors[0];
    if (!door) return;
    const first = door.elapsed === 0;
    const next = shownClock(door.elapsed, deltaMs, {
      mayStart: first && !covered(),
      // A Team-Up splash comes over the table without a redraw.
      drawn: this.#drawn !== null && !this.#scene.scene.isActive(SCENES.teamUpSplash),
    });
    if (next === door.elapsed) return;
    door.elapsed = next;
    if (next >= (appSession().settings.reducedMotion ? STILL_DOOR_MS : DOOR_MS)) {
      this.#doors.shift();
      this.#drawn = null;
      redraw();
    } else if (first) redraw();
    else this.#drawn?.show(next);
  }

  drawOver(view: SceneryOverView): void {
    this.#drawn = null;
    const game = appSession().store.state.game;
    if (!game) return;
    this.#remember(game, view);
    const door = this.#doors[0];
    if (!door || door.elapsed === 0 || !view.visible) return;
    const stood = this.#stood.get(door.schemeId) ?? {
      x: view.viewport.x + view.viewport.width / 2,
      y: view.viewport.y,
      width: 0,
      height: 0,
    };
    // The docked log or mission card stands beside the table and is no card of `taken`'s.
    const table = tableOf(this.#scene, view);
    if (underSheet(view, table.viewport)) return;
    const taken = [...view.taken(), ...view.ground().reserved, ...table.docked];
    const at = JSON.stringify([table.viewport, view.slot]);
    const kept = door.spot?.at === at ? door.spot.found : null;
    // Looked for again only once something has come to stand where it was. The log line is its own ground.
    if (!kept || (!kept.inSlot && taken.some((rect) => overlaps(kept.rect, rect))))
      door.spot = { at, found: spotFor(view, table.viewport, stood, taken) };
    const spot = door.spot!.found;
    // Neither: the hand says it, and the next door has its turn.
    if (spot) this.#drawDoor(game, door, spot);
    else this.#doors.shift();
  }

  #remember(game: GameState, view: SceneryOverView): void {
    for (const instance of Object.values(game.instances)) {
      if (!CELL_SCHEMES.includes(instance.cardId) || instance.tucked.length === 0) continue;
      const rect = view.focusRects.get(focusKey({ kind: "card", instanceId: instance.instanceId }));
      if (rect) this.#stood.set(instance.instanceId, rect);
    }
  }

  #drawDoor(game: GameState, door: Door, spot: Spot): void {
    const scene = this.#scene;
    const { card: width, frame, line, lineWidth } = spot.size;
    const height = Math.round(width / CARD_ASPECT);
    const hinge = Math.ceil(width * HINGE);
    const left = line === "under" ? Math.max(0, (spot.rect.width - (hinge + width + 2 * frame)) / 2) : 0;
    const rect: Rect = {
      x: Math.round(spot.rect.x + left + hinge + frame),
      y: Math.round(spot.rect.y + frame),
      width,
      height,
    };
    const doorway = { x: rect.x - frame, y: rect.y - frame, width: width + 2 * frame, height: height + 2 * frame };

    // The jamb, and the light beyond it.
    const jamb = scene.add.graphics().setDepth(995);
    jamb.fillStyle(signal.caution.hex, 1).fillRect(doorway.x, doorway.y, doorway.width, doorway.height);
    jamb.lineStyle(4, surface.void.hex, 1).strokeRect(doorway.x, doorway.y, doorway.width, doorway.height);

    // A hand this device does not draw face up keeps its card to itself (#887).
    const cardId = doorCard(game.instances[door.instanceId]?.cardId, door.handOf, handVisibleHere);
    const card = cardId === null ? undefined : cardOf(game, door.instanceId);
    const face = faceOf(game, door.instanceId);
    const source = card ? artFor(card, face) : CARD_BACKS.player;
    const image = drawArt(scene, cardArt(scene).request(scene, source), rect, { fit: "cover" });
    const parts: { setAlpha(alpha: number): unknown }[] = [jamb];
    if (spot.inSlot) {
      // Over the log line's own words.
      const { x, y, width: w, height: h } = spot.rect;
      const plate = scene.add.graphics().setDepth(994);
      plate.fillStyle(surface.void.hex, 1).fillRect(x, y, w, h);
      plate.lineStyle(2.5, signal.caution.hex, 1).strokeRect(x, y, w, h);
      parts.push(plate);
    }
    if (image) parts.push(image.setDepth(996));
    else {
      const blank = scene.add.graphics().setDepth(996);
      fillCardShape(blank.fillStyle(surface.parchment.hex, 1), rect);
      parts.push(blank);
      if (card) {
        const name = scene.add
          .text(rect.x + width / 2, rect.y + height / 2, cardName(game, door.instanceId), {
            ...textStyle(typeRole.rowTitle, surface.ink.hex),
            align: "center",
            wordWrap: { width: width - 6 },
          })
          .setOrigin(0.5)
          .setDepth(996);
        parts.push(name);
      }
    }

    const leaf = scene.add.graphics().setPosition(doorway.x, doorway.y).setDepth(997);
    drawLeaf(leaf, doorway.width, doorway.height);
    parts.push(leaf);

    const ground =
      line === "under"
        ? { x: spot.rect.x, y: doorway.y + doorway.height + 4, width: spot.rect.width }
        : {
            x: doorway.x + doorway.width + 6,
            y: doorway.y + (doorway.height - LINE_HEIGHT) / 2,
            width: lineWidth,
          };
    const words =
      door.freedBy === null ? t("cellDoor.freed") : t("cellDoor.freedBy", { hero: heroName(game, door.freedBy) });
    // The card is small on a phone, so the caption names the ally too, where its face may be shown.
    const lines = [
      ...(card ? [{ words: cardName(game, door.instanceId), spec: typeRole.stat }] : []),
      { words, spec: card ? typeRole.rowTitle : typeRole.stat },
    ].map(({ words: said, spec }) => {
      const made = scene.add.text(0, 0, said, textStyle(spec, surface.inkOnHue.hex)).setOrigin(0.5).setDepth(998);
      fitText(made, ground.width - 10, spec.size);
      return made;
    });
    const plateWidth = Math.min(ground.width, Math.max(...lines.map((line) => line.width)) + 16);
    const middle = { x: ground.x + ground.width / 2, y: ground.y + LINE_HEIGHT / 2 };
    const plate = scene.add.graphics().setDepth(997);
    plate.fillStyle(signal.caution.hex, 1);
    plate.fillRect(middle.x - plateWidth / 2, ground.y, plateWidth, LINE_HEIGHT);
    plate.lineStyle(2.5, surface.void.hex, 1);
    plate.strokeRect(middle.x - plateWidth / 2, ground.y, plateWidth, LINE_HEIGHT);
    let top = middle.y - lines.reduce((sum, line) => sum + line.height, 0) / 2;
    for (const line of lines) {
      line.setPosition(middle.x, top + line.height / 2);
      top += line.height;
    }
    parts.push(plate, ...lines);

    const hover = new Map<string, HoverCardIdRect>();
    if (cardId !== null) hover.set(hoverSlotOf(cardId, "cell-door"), { ...rect, cardId, face });
    const reduced = appSession().settings.reducedMotion;
    const show = (elapsed: number): void => {
      const { open, alpha } = doorFrame(elapsed, reduced);
      leaf.setScale(1 - (1 - SWUNG) * open, 1);
      for (const part of parts) part.setAlpha(alpha);
    };
    this.#drawn = { ground: spot.rect, hover, face: cardId !== null, inSlot: spot.inSlot, show };
    show(door.elapsed);
  }
}
