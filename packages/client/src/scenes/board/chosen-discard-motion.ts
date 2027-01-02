/**
 * Draws the cards of `view/chosen-discard.ts`, one at a time, on a table of loose cards. Held as data with a start time,
 * as the Board's other motion is, so a redraw resumes it; it takes no press.
 */
import type Phaser from "phaser";
import { locateCard, type GameEvent, type InstanceId } from "@mc/engine";
import { cardArt, drawArt } from "../../art/card-art.js";
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import { accent, surface, typeRole } from "../../tokens.js";
import { fillCardShape, strokeCardShape } from "../../ui/card-frame.js";
import { textStyle } from "../../ui/theme.js";
import { attachmentArt, type BoardModel } from "../../view/board-model.js";
import {
  CHOSEN_DISCARD,
  chosenDiscardsOf,
  discardPose,
  stampPose,
  type ChosenDiscard,
} from "../../view/chosen-discard.js";
import { withoutFromDiscards } from "../../view/held-piles.js";
import type { ArtSource } from "../../art/art-source.js";
import { CARD_ASPECT, type Rect } from "../../view/layout.js";
import { cardName } from "../../view/names-shown.js";
import { lerp } from "../../view/motion-math.js";
import { tableGame } from "../../view/table-game.js";
import { pileKey } from "./context.js";
import type { TableChangeView } from "./table-change-motion.js";

const DEPTH = 996;

interface Entry extends ChosenDiscard {
  /** Where it lay, as last drawn. */
  from: Rect | null;
  startedAt: number | null;
  heard: boolean;
}

export class ChosenDiscardMotion {
  readonly #scene: Phaser.Scene;
  #entries: Entry[] = [];
  /** Where each card lay at the last draw: a card just discarded is no longer drawn. */
  #seen: ReadonlyMap<InstanceId, Rect> = new Map();
  #drawn: { destroy(): void }[] = [];
  #timers: { remove(): void }[] = [];
  #redraw: (() => void) | null = null;

  constructor(scene: Phaser.Scene) {
    this.#scene = scene;
  }

  /** Whether this card is shown leaving by this, so nothing else flies it. */
  has(id: InstanceId): boolean {
    return this.#entries.some((entry) => entry.instanceId === id);
  }

  clear(): void {
    this.#clearDrawn();
    this.#entries = [];
    this.#seen = new Map();
  }

  get playing(): boolean {
    const startedAt = this.#entries[0]?.startedAt ?? null;
    return startedAt !== null && this.#scene.time.now - startedAt < CHOSEN_DISCARD.total;
  }

  /**
   * A press ends the one playing, with its pile as it now is. One still waiting for the table stays: the press that
   * gets the villain phase on to where it can be shown must not lose it. True when there was one playing.
   */
  finish(): boolean {
    if (this.#entries[0]?.startedAt == null) return false;
    this.#clearDrawn();
    this.#entries.shift();
    if (this.#redraw) this.#redrawOnRelease(this.#redraw);
    return true;
  }

  /** A press still down keeps the draw for after its release: it finds the control it went down on. */
  #redrawOnRelease(redraw: () => void): void {
    this.#timers.push(
      this.#scene.time.delayedCall(16, () => {
        if (this.#scene.input?.activePointer?.isDown) this.#redrawOnRelease(redraw);
        else redraw();
      }),
    );
  }

  /** Takes in a command's events; `flown` are the cards already shown on their way. */
  land(events: readonly GameEvent[], flown: ReadonlySet<InstanceId>): void {
    if (appSession().settings.reducedMotion) return;
    for (const one of chosenDiscardsOf(events))
      if (!flown.has(one.instanceId) && !this.has(one.instanceId))
        this.#entries.push({
          ...one,
          from: this.#seen.get(one.instanceId) ?? null,
          startedAt: null,
          heard: false,
        });
  }

  /** The model to draw: a card still on its way is not yet on the discard pile it shows. */
  heldModel(
    live: BoardModel,
    looseCards: boolean,
    topOf: (pile: readonly InstanceId[]) => ArtSource | null,
  ): BoardModel {
    if (!looseCards || appSession().settings.reducedMotion) return live;
    const now = this.#scene.time.now;
    const onTheWay = this.#entries.filter(
      ({ startedAt }) => startedAt === null || now - startedAt < CHOSEN_DISCARD.pileAt,
    );
    return withoutFromDiscards(live, new Set(onTheWay.map((entry) => entry.instanceId)), topOf);
  }

  /** Once a Board draw, over the table. */
  draw(view: TableChangeView): void {
    this.#clearDrawn();
    const { layout, frame } = view;
    // Reduced motion switched on since the cards were queued ends them all.
    if (!layout.looseCards || appSession().settings.reducedMotion) return this.clear();
    this.#redraw = view.redraw;
    const entry = this.#entries[0];
    if (entry) this.#advance(entry, view);
    this.#seen = new Map(frame.hitRects);
  }

  /** Looks again, without drawing, until the other motion is over: its end may make no draw of its own. */
  #awaitStill(moving: () => boolean, redraw: () => void): void {
    this.#timers.push(
      this.#scene.time.delayedCall(50, () => {
        if (moving()) this.#awaitStill(moving, redraw);
        else redraw();
      }),
    );
  }

  #advance(entry: Entry, view: TableChangeView): void {
    if (entry.startedAt === null && view.moving?.()) return this.#awaitStill(view.moving, view.redraw);
    // A table behind the engine still has the card in play: it waits until the discard has happened there.
    const live = appSession().store.state.game;
    const game = tableGame(live);
    const there = !!game && locateCard(game, entry.instanceId)?.kind === entry.pile.kind;
    if (view.visible && (there || entry.startedAt !== null)) return this.#play(entry, view);
    // The table has caught up and the card is no longer on that pile (shuffled back at once): it is never shown.
    const gone = game === live && !there && entry.startedAt === null;
    if (gone) this.#entries.shift();
    // Covered or behind: it looks again shortly, as nothing else may draw the table.
    this.#timers.push(this.#scene.time.delayedCall(gone ? 0 : 400, view.redraw));
  }

  #clearDrawn(): void {
    for (const object of this.#drawn.splice(0)) object.destroy();
    for (const timer of this.#timers.splice(0)) timer.remove();
  }

  #play(entry: Entry, view: TableChangeView): void {
    const scene = this.#scene;
    const game = tableGame(appSession().store.state.game);
    if (!game) return;
    const { viewport, zones } = view.layout;
    const first = entry.startedAt === null;
    entry.startedAt ??= scene.time.now;
    const elapsed = scene.time.now - entry.startedAt;
    if (elapsed >= CHOSEN_DISCARD.total) {
      this.#entries.shift();
      this.#timers.push(scene.time.delayedCall(0, view.redraw));
      return;
    }
    if (first) appSession().music?.playAnimationSound("event-rise");
    // Another seat's pile is at their place in the team column; with neither on screen the card does not fly.
    const { pile } = entry;
    const end: Rect | null =
      pile.kind === "encounterDiscard"
        ? (view.frame.pileRects.get(pileKey("encounterDiscard")) ?? zones.encounter ?? null)
        : (view.frame.pileRects.get(pileKey("discard", pile.playerId)) ??
          (pile.playerId === view.seat ? zones.hand : view.frame.seatViewRects.get(pile.playerId)) ??
          null);
    const width = Math.round(Math.max(150, Math.min(260, Math.min(viewport.width, viewport.height) * 0.3)));
    const height = Math.round(width / CARD_ASPECT);
    const held = { x: viewport.x + viewport.width / 2, y: viewport.y + viewport.height * 0.42 };
    const centre = (rect: Rect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
    const from = entry.from ?? zones.playArea ?? viewport;

    const local: Rect = { x: -width / 2, y: -height / 2, width, height };
    const image = drawArt(scene, cardArt(scene).request(scene, attachmentArt(game, entry.instanceId)), local, {
      fit: "cover",
    });
    const frame = scene.add.graphics();
    if (!image) fillCardShape(frame.fillStyle(surface.parchment.hex, 1), local);
    strokeCardShape(frame.lineStyle(4, surface.ink.hex, 1), local);
    const name = scene.add
      .text(0, 0, image ? "" : cardName(game, entry.instanceId), textStyle(typeRole.emphasis, surface.inkOnHue.hex))
      .setOrigin(0.5);
    const card = scene.add.container(0, 0, [...(image ? [image] : []), frame, name]).setDepth(DEPTH);

    const middle = end ? centre(end) : held;
    const stampText = scene.add
      .text(0, 0, t("board.discardedStamp").toUpperCase(), textStyle(typeRole.villainTitle, surface.paper.hex))
      .setFontSize(width < 200 ? 18 : 24)
      .setOrigin(0.5);
    const plate = scene.add
      .graphics()
      .fillStyle(accent.heroRed.hex, 1)
      .fillRect(-stampText.width / 2 - 8, -stampText.height / 2 - 3, stampText.width + 16, stampText.height + 6);
    // Kept on the screen where the pile is at its edge.
    const reach = stampText.width / 2 + 14;
    const stamp = scene.add
      .container(Math.max(viewport.x + reach, Math.min(viewport.x + viewport.width - reach, middle.x)), middle.y, [
        plate,
        stampText,
      ])
      .setDepth(DEPTH + 1);
    this.#drawn.push(card, stamp);

    const at = (ms: number): void => {
      if (!card.active) return;
      // With nowhere to fly it stays where it is held, under the stamp.
      const pose = discardPose(ms) ?? (end ? null : { up: 1, away: 0 });
      card.setVisible(pose !== null);
      if (pose) {
        const away = end ? pose.away : 0;
        const start = centre(from);
        const x = lerp(lerp(start.x, held.x, pose.up), middle.x, away);
        const y = lerp(lerp(start.y, held.y, pose.up), middle.y, away);
        const scale = lerp(lerp(from.width / width, 1, pose.up), end ? end.width / width : 1, away);
        card.setPosition(x, y).setScale(Math.min(1, scale));
      }
      if (ms >= CHOSEN_DISCARD.pileAt && !entry.heard) {
        entry.heard = true;
        appSession().music?.playAnimationSound("card-discarded");
      }
      const mark = stampPose(ms);
      stamp.setVisible(mark !== null);
      if (mark) stamp.setScale(mark.scale).setAngle(mark.angle).setAlpha(mark.alpha);
    };
    at(elapsed);
    const tween = scene.tweens.addCounter({
      from: elapsed,
      to: CHOSEN_DISCARD.total,
      duration: CHOSEN_DISCARD.total - elapsed,
      onUpdate: (counter) => at(counter.getValue() ?? CHOSEN_DISCARD.total),
    });
    this.#timers.push(tween, scene.time.delayedCall(CHOSEN_DISCARD.total - elapsed + 10, view.redraw));
    // The pile takes the card in as it lands.
    if (elapsed < CHOSEN_DISCARD.pileAt)
      this.#timers.push(scene.time.delayedCall(CHOSEN_DISCARD.pileAt - elapsed, view.redraw));
  }
}
