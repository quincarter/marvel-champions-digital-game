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
import { keepDiscardPile } from "../../view/held-piles.js";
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
  /** The table as shown before the card left: its pile stays so until the card lands. */
  readonly before: BoardModel | null;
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
  /** The model the table was last drawn from. */
  #shown: BoardModel | null = null;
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
    this.#shown = null;
  }

  /**
   * A press ends the one playing, with its pile as it now is. One still waiting for the table stays: the press that
   * gets the villain phase on to where it can be shown must not lose it. True when there was one playing.
   */
  finish(): boolean {
    if (this.#entries[0]?.startedAt == null) return false;
    this.#clearDrawn();
    this.#entries.shift();
    if (this.#redraw) this.#timers.push(this.#scene.time.delayedCall(0, this.#redraw));
    return true;
  }

  /** Takes in a command's events; `flown` are the cards already shown on their way. */
  land(events: readonly GameEvent[], flown: ReadonlySet<InstanceId>): void {
    if (appSession().settings.reducedMotion) return;
    for (const one of chosenDiscardsOf(events))
      if (!flown.has(one.instanceId) && !this.has(one.instanceId))
        this.#entries.push({
          ...one,
          from: this.#seen.get(one.instanceId) ?? null,
          before: this.#shown,
          startedAt: null,
          heard: false,
        });
  }

  /** The model to draw: a discard pile keeps its count and top card until the card flying to it has landed. */
  heldModel(live: BoardModel, looseCards: boolean): BoardModel {
    let model = live;
    // Latest first, so the pile shows what it had before the earliest card still on its way.
    for (const { before, pile, startedAt } of looseCards ? [...this.#entries].reverse() : []) {
      if (!before || before.perspectiveId !== live.perspectiveId) continue;
      if (startedAt !== null && this.#scene.time.now - startedAt >= CHOSEN_DISCARD.pileAt) continue;
      if (pile.kind === "encounterDiscard") model = keepDiscardPile(model, before, "encounter");
      else if (pile.playerId === live.perspectiveId) model = keepDiscardPile(model, before, "mine");
    }
    this.#shown = model;
    return model;
  }

  /** Once a Board draw, over the table. */
  draw(view: TableChangeView): void {
    this.#clearDrawn();
    const { layout, frame } = view;
    if (!layout.looseCards) return this.clear();
    this.#redraw = view.redraw;
    const entry = this.#entries[0];
    if (entry) this.#advance(entry, view);
    this.#seen = new Map(frame.hitRects);
  }

  #advance(entry: Entry, view: TableChangeView): void {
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
    const pile =
      view.frame.pileRects.get(
        entry.pile.kind === "discard" ? pileKey("discard", entry.pile.playerId) : pileKey("encounterDiscard"),
      ) ?? (entry.pile.kind === "discard" ? zones.hand : zones.encounter);
    const width = Math.round(Math.max(150, Math.min(260, Math.min(viewport.width, viewport.height) * 0.3)));
    const height = Math.round(width / CARD_ASPECT);
    const held = { x: viewport.x + viewport.width / 2, y: viewport.y + viewport.height * 0.42 };
    const centre = (rect: Rect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
    const from = entry.from ?? zones.playArea ?? viewport;
    const end = pile ?? viewport;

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

    const middle = centre(end);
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
      const pose = discardPose(ms);
      card.setVisible(pose !== null);
      if (pose) {
        const start = centre(from);
        const x = lerp(lerp(start.x, held.x, pose.up), middle.x, pose.away);
        const y = lerp(lerp(start.y, held.y, pose.up), middle.y, pose.away);
        const scale = lerp(lerp(from.width / width, 1, pose.up), end.width / width, pose.away);
        card.setPosition(x, y).setScale(Math.min(1, scale));
      } else if (!entry.heard) {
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
