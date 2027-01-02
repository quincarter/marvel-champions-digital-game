/**
 * The Board's two "did you see that" moments (issue #1655), found by `view/table-changes.ts`:
 *
 * - an attached card changing host flies, as a readable card, from the old holder to the new one, which then flashes
 *   (under reduced motion: no flight, a still highlight on the new holder);
 * - a player card removed from the game out of a hand or a deck is shown in a strip under the title bar, like the mill
 *   reveal's (`motion.ts`), until a tap or its hold closes it.
 *
 * Held as data with start times, as the rest of the Board's motion is, so a redraw resumes rather than restarts. A
 * clock starts only once the table is uncovered.
 */
import type Phaser from "phaser";
import { cardOf, type GameEvent, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { artFor, CARD_BACKS, defaultFaceFor } from "../../art/art-source.js";
import { cardArt, drawArt } from "../../art/card-art.js";
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import { accent, signal, surface, typeRole } from "../../tokens.js";
import { closeExhibit, drawExhibitCase, drawExhibitRows, exhibitRowsHeight } from "../../ui/exhibit-case.js";
import { museumExhibit } from "./scenery/museum-mount.js";
import { fillCardShape, strokeCardShape } from "../../ui/card-frame.js";
import { HoverPreview, screenHoverArea } from "../../ui/card-hover-preview.js";
import { onTap } from "../../ui/tap.js";
import { textStyle } from "../../ui/theme.js";
import { fitText } from "../../ui/widgets.js";
import type { HoverCardIdRect } from "../../view/card-hover.js";
import { CARD_ASPECT, type BoardLayout, type Rect } from "../../view/layout.js";
import { clampedProgress, easeBoth, lerp } from "../../view/motion-math.js";
import { warningsRoom } from "../../view/warnings-room.js";
import { attachmentArt } from "../../view/board-model.js";
import { sliceWithin } from "../../view/play-area-row.js";
import {
  FRESH_WATCH,
  quietRemovalsOf,
  watchTable,
  type RemovalZone,
  type TableWatch,
} from "../../view/table-changes.js";
import { holderRect, TableMoments, type HandOverMoment } from "../../view/table-moments.js";
import { playerName } from "../../view/names.js";
import { tableGame } from "../../view/table-game.js";
import { REMOVED_MORE_W, removedRow } from "../../view/removed-strip.js";
import { replayCovers } from "../../view/replay-cover.js";
import { SCENES } from "../keys.js";
import type { PileViewData } from "../pile-view.js";
import { ChosenDiscardMotion } from "./chosen-discard-motion.js";
import type { BoardFrame } from "./context.js";

/** The hand-over's flight: much longer than a chip's travel (`motion.cardMoveMs`), so the card can be read. */
export const HAND_OVER_FLIGHT_MS = 700;
/** The new holder's flash once the card lands. */
const HAND_OVER_FLASH_MS = 600;
/** The still highlight that stands for both under reduced motion. */
const HAND_OVER_STILL_MS = 1800;
/** How long the removed-card strip stays once on screen. */
export const REMOVED_HOLD_MS = 5000;
const REMOVED_FADE_MS = 260;

/** What the last draw of each needs from the Board. */
export interface TableChangeView {
  readonly frame: BoardFrame;
  readonly layout: BoardLayout;
  /** The seat whose side of the table is drawn: a looked-at teammate's while one is viewed. */
  readonly seat: PlayerId | null;
  /** False while a sheet or a full-screen villain phase covers the table. */
  readonly visible: boolean;
  readonly redraw: () => void;
  /** Whether a command's own motion is still playing, which a picked card waits out. */
  readonly moving?: () => boolean;
}

export class TableChangeMotion {
  readonly #scene: Phaser.Scene;
  #watch: TableWatch = FRESH_WATCH;
  #quiet = new Set<InstanceId>();
  readonly #moments = new TableMoments();
  #flights: Phaser.Tweens.Tween[] = [];
  #poll: Phaser.Time.TimerEvent | null = null;
  #timers: Phaser.Time.TimerEvent[] = [];
  #hover: HoverPreview | null = null;
  #plain = new Map<string, HoverCardIdRect>();
  /** Durable records for the e2e: the animation itself is on screen for a moment. */
  #lastHandOver: { instanceId: InstanceId; from: InstanceId; to: InstanceId } | null = null;
  #lastRemoved: { instanceIds: readonly InstanceId[]; zone: RemovalZone } | null = null;

  /** A picked card in play being discarded (`chosen-discard-motion.ts`). */
  readonly chosen: ChosenDiscardMotion;

  constructor(scene: Phaser.Scene) {
    this.#scene = scene;
    this.chosen = new ChosenDiscardMotion(scene);
  }

  /** Whether a card changes hands or a picked one is on its way to its pile. */
  get playing(): boolean {
    return this.chosen.playing || this.#flights.some((flight) => flight.isPlaying());
  }

  get lastHandOver(): { instanceId: InstanceId; from: InstanceId; to: InstanceId } | null {
    return this.#lastHandOver;
  }

  get lastRemoved(): { instanceIds: readonly InstanceId[]; zone: RemovalZone } | null {
    return this.#lastRemoved;
  }

  /** A new game, an undo or a replay seek: the next table is only the starting point. */
  reset(): void {
    this.#watch = FRESH_WATCH;
    this.#quiet.clear();
    this.#moments.clear();
    this.chosen.clear();
    this.#lastHandOver = null;
    this.#lastRemoved = null;
    this.#clearDrawn();
    this.#poll?.remove();
    this.#poll = null;
    this.#hover?.destroy();
    this.#hover = null;
  }

  /** Watch again, or a Skip out of it: the next table is taken as it stands, and nothing told before it is still up. */
  rewind(): void {
    this.#watch = FRESH_WATCH;
    this.#moments.clear();
    this.#clearDrawn();
  }

  /** A resumed villain phase replays what was already seen: nothing of it is told again. */
  muteUntilCaughtUp(): void {
    this.#watch = { ...this.#watch, muted: true };
  }

  /** Takes in a command's events: which of the cards they remove get no reveal (`quietRemovalsOf`). */
  land(events: readonly GameEvent[], game: GameState, flown: ReadonlySet<InstanceId> = new Set()): void {
    this.chosen.land(events, flown);
    this.catchUp(events, game);
  }

  /** Several commands at once, already seen or played elsewhere: none of them is shown again. */
  catchUp(events: readonly GameEvent[], game: GameState): void {
    for (const id of quietRemovalsOf(events, game)) this.#quiet.add(id);
  }

  /**
   * Takes in the table now drawn. True when it shows something new to draw; `removed` are the cards a reveal was
   * queued for, so the mill strip does not show them a second time. `replay` is the villain phase replaying over the
   * table: open, and whether it is still behind the engine.
   */
  observe(
    drawn: GameState,
    replay: { readonly open: boolean; readonly behind: boolean },
  ): { readonly changed: boolean; readonly removed: ReadonlySet<InstanceId> } {
    const { watch, changes } = watchTable(this.#watch, drawn, this.#quiet, replay.behind);
    this.#watch = watch;
    // Caught up with the engine: a card played earlier can still be removed by an encounter card later on.
    if (!replay.open) this.#quiet.clear();
    // A card put into The Collection has its own callout, with the count that loses the game (`./loss-callout.ts`).
    const told = appSession().settings.lossCallouts
      ? changes.removals.filter((removal) => removal.zone !== "collection")
      : changes.removals;
    for (const handOver of changes.handOvers) {
      this.#moments.addHandOver(handOver);
      this.#lastHandOver = { instanceId: handOver.instanceId, from: handOver.from, to: handOver.to };
    }
    for (const zone of ["removedFromGame", "collection"] as const) {
      const cards = told.filter((removal) => removal.zone === zone);
      if (cards.length === 0) continue;
      this.#lastRemoved = { instanceIds: this.#moments.addRemovals(zone, cards), zone };
    }
    return {
      changed: changes.handOvers.length > 0 || told.length > 0,
      removed: new Set(told.map((removal) => removal.instanceId)),
    };
  }

  #clearDrawn(): void {
    for (const flight of this.#flights) flight.stop();
    this.#flights = [];
    for (const timer of this.#timers) timer.remove();
    this.#timers = [];
  }

  /** Checks back while something covers the table, so what waits plays the moment it is gone. */
  #wait(redraw: () => void): void {
    this.#poll ??= this.#scene.time.delayedCall(400, () => {
      this.#poll = null;
      redraw();
    });
  }

  /**
   * Draws the hand-over now showing at its current moment. Called once per Board draw, over the table. True while one is
   * playing, which an announcement across the table waits for.
   */
  drawHandOvers(view: TableChangeView): boolean {
    this.#clearDrawn();
    this.#plain.clear();
    const scene = this.#scene;
    // The table on screen, which is behind the engine while the villain phase replays.
    const game = tableGame(appSession().store.state.game);
    if (!game) return false;
    const reduced = appSession().settings.reducedMotion;
    const now = scene.time.now;
    const lasts = reduced ? HAND_OVER_STILL_MS : HAND_OVER_FLIGHT_MS + HAND_OVER_FLASH_MS;
    const entry = this.#moments.handOver(now, lasts, view.visible);
    if (!entry) return false;
    if (!view.visible) {
      this.#wait(view.redraw);
      return false;
    }
    entry.from = holderRect(game, entry.handOver.from, view.frame, view.layout.zones, view.seat) ?? entry.from;
    const drawnAt = holderRect(game, entry.handOver.to, view.frame, view.layout.zones, view.seat);
    entry.to = drawnAt ?? entry.to;
    // A table that scrolls can have it out of the window, or partly under the pinned bars.
    const { maxScroll, tableWindow } = view.layout;
    const holder = drawnAt && maxScroll > 0 ? sliceWithin(drawnAt, tableWindow) : drawnAt;
    entry.startedAt ??= now;
    const elapsed = now - entry.startedAt;
    const flying = !reduced && elapsed < HAND_OVER_FLIGHT_MS;
    // The clock's end draws the table once more, which drops the flight or the highlight.
    const next = flying ? HAND_OVER_FLIGHT_MS : lasts;
    this.#timers.push(scene.time.delayedCall(next - elapsed + 10, view.redraw));
    if (flying) this.#fly(game, entry, elapsed, view.layout.viewport);
    else if (holder) this.#flash(holder, reduced ? null : lasts - elapsed);
    // No flight and no holder in sight (another phone tab, or scrolled away): the card itself, still, at the top.
    else if (reduced) {
      const { instanceId, cardId } = entry.handOver;
      const { container, width, height } = this.#card(game, instanceId, view.layout.viewport);
      const [x, y] = [tableWindow.x + tableWindow.width / 2, tableWindow.y + height / 2 + 12];
      container.setPosition(x, y);
      if (game.instances[instanceId]?.faceup)
        this.#plain.set(`handed:${instanceId}`, { x: x - width / 2, y: y - height / 2, width, height, cardId });
    }
    return true;
  }

  /** The new holder's highlight: fading over `fadeMs`, or still when null. */
  #flash(rect: Rect, fadeMs: number | null): void {
    const g = this.#scene.add.graphics().setDepth(990);
    const pad = 3;
    g.fillStyle(signal.caution.hex, 0.22).fillRect(rect.x, rect.y, rect.width, rect.height);
    g.lineStyle(6, surface.ink.hex, 1).strokeRect(
      rect.x - pad,
      rect.y - pad,
      rect.width + 2 * pad,
      rect.height + 2 * pad,
    );
    g.lineStyle(3, signal.caution.hex, 1).strokeRect(
      rect.x - pad,
      rect.y - pad,
      rect.width + 2 * pad,
      rect.height + 2 * pad,
    );
    if (fadeMs !== null)
      this.#flights.push(
        this.#scene.tweens.add({
          targets: g,
          alpha: { from: Math.min(1, fadeMs / HAND_OVER_FLASH_MS), to: 0 },
          duration: fadeMs,
          ease: "Quad.easeIn",
        }),
      );
  }

  /** An attachment as a card of its own, at reading size, centered on its container. */
  #card(
    game: GameState,
    instanceId: InstanceId,
    viewport: Rect,
  ): { readonly container: Phaser.GameObjects.Container; readonly width: number; readonly height: number } {
    const scene = this.#scene;
    // A facedown attachment crosses as its back, unnamed.
    const card = game.instances[instanceId]?.faceup ? cardOf(game, instanceId) : undefined;
    const width = Math.round(Math.max(100, Math.min(180, Math.min(viewport.width, viewport.height) * 0.3)));
    const height = Math.round(width / CARD_ASPECT);
    const local: Rect = { x: -width / 2, y: -height / 2, width, height };
    const image = drawArt(scene, cardArt(scene).request(scene, attachmentArt(game, instanceId)), local, {
      fit: "cover",
    });
    const frame = scene.add.graphics();
    if (!image) fillCardShape(frame.fillStyle(surface.parchment.hex, 1), local);
    strokeCardShape(frame.lineStyle(4, signal.caution.hex, 1), local);
    const name = scene.add
      .text(0, height / 2 + 4, card?.name ?? "", {
        ...textStyle(typeRole.emphasis, surface.paper.hex),
        backgroundColor: "#111111",
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5, 0)
      .setVisible(card !== undefined);
    fitText(name, width, typeRole.emphasis.size);
    const container = scene.add.container(0, 0, [...(image ? [image] : []), frame, name]).setDepth(995);
    return { container, width, height };
  }

  /** The card in flight: it grows off the old holder, crosses at reading size and settles onto the new one. */
  #fly(game: GameState, entry: HandOverMoment, elapsed: number, viewport: Rect): void {
    const scene = this.#scene;
    const { container, width, height } = this.#card(game, entry.handOver.instanceId, viewport);
    // A holder that is not on screen (another phone tab) still has a direction: the card comes from, or goes to, the
    // top.
    const centerOf = (rect: Rect | null): { x: number; y: number } =>
      rect
        ? { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
        : { x: viewport.x + viewport.width / 2, y: viewport.y + height / 2 };
    const from = centerOf(entry.from);
    const to = centerOf(entry.to);
    // The whole card stays on screen at its full size, wherever its holders sit.
    const inside = (value: number, half: number, size: number): number =>
      Math.max(half + 4, Math.min(size - half - 4, value));

    const place = (at: number): void => {
      if (!container.active) return;
      const t01 = clampedProgress(at, HAND_OVER_FLIGHT_MS);
      // Ease in and out, so it lifts off and lands gently.
      const eased = easeBoth(t01);
      const scale = t01 < 0.2 ? lerp(0.45, 1, t01 / 0.2) : t01 > 0.75 ? lerp(1, 0.45, (t01 - 0.75) / 0.25) : 1;
      const x = lerp(from.x, to.x, eased);
      const y = lerp(from.y, to.y, eased);
      // Held inside the screen while it is large; free to reach the holder's own center as it shrinks onto it.
      const held = (scale - 0.45) / 0.55;
      container.setPosition(
        lerp(x, inside(x, width / 2, viewport.width), held),
        lerp(y, inside(y, height / 2 + 12, viewport.height), held),
      );
      container.setScale(scale);
    };
    place(elapsed);
    this.#flights.push(
      scene.tweens.addCounter({
        from: elapsed,
        to: HAND_OVER_FLIGHT_MS,
        duration: HAND_OVER_FLIGHT_MS - elapsed,
        onUpdate: (tween) => place(tween.getValue() ?? HAND_OVER_FLIGHT_MS),
      }),
    );
  }

  /**
   * Draws the oldest removed-card strip in `area`, under its title bar. True while one waits or shows: the strip's slot
   * is taken, so the mill and loss strips wait.
   */
  drawReveal(area: Rect, view: TableChangeView): boolean {
    const scene = this.#scene;
    const now = scene.time.now;
    const entry = this.#moments.removal(now, REMOVED_HOLD_MS, view.visible);
    const game = appSession().store.state.game;
    if (!entry || !game || !view.visible) {
      this.#drawHover();
      if (entry && game) this.#wait(view.redraw);
      return entry !== null && game !== null;
    }
    entry.shownAt ??= now;
    this.#timers.push(scene.time.delayedCall(REMOVED_HOLD_MS - (now - entry.shownAt) + 20, view.redraw));

    // The screen's own shape: `area` is only the table beside a docked villain phase or a guide rail.
    const { formFactor } = view.layout;
    const phone = formFactor === "phone" || formFactor === "phoneLandscape";
    const pad = 8;
    const titleHeight = 22;
    // With several heroes at the table, whose card it was goes under its name.
    const owned = game.players.length > 1;
    const count = entry.cards.length;
    // In the Collector's museum, a card put into The Collection goes on display (#1682): a case over its picture and
    // museum labels in place of the names.
    const labels =
      entry.zone === "collection" ? entry.cards.flatMap((each) => museumExhibit(game, each.instanceId) ?? []) : [];
    const exhibits = labels.length > 0;
    const short = view.layout.viewport.height < 500;
    const nameHeight = exhibits ? exhibitRowsHeight(labels.length, short) + 8 : owned ? 34 : 18;
    const strip = warningsRoom(view.layout.warnings, area, view.layout.viewport);
    const room = strip.area.width - 2 * (pad + 6);
    const height0 = phone ? Math.min(128, area.height * 0.2) : Math.min(220, area.height * 0.28);
    const row = removedRow(count, room, height0);
    const { cardWidth, cardHeight, width: rowWidth } = row;
    const panelWidth = Math.round(Math.min(strip.area.width - 12, Math.max(rowWidth, phone ? 230 : 300) + 2 * pad));
    const panel: Rect = {
      x: Math.round(strip.area.x + (strip.area.width - panelWidth) / 2),
      y: Math.round(strip.area.y + strip.topClear),
      width: panelWidth,
      height: pad * 2 + titleHeight + cardHeight + nameHeight,
    };
    const dismiss = (): void => {
      this.#moments.dismiss(entry);
      view.redraw();
    };

    const g = scene.add.graphics().setDepth(1000);
    g.fillStyle(surface.ink.hex, 0.95).fillRect(panel.x, panel.y, panel.width, panel.height);
    g.lineStyle(3, accent.heroRed.hex, 1).strokeRect(panel.x, panel.y, panel.width, panel.height);
    const zone = scene.add
      .zone(panel.x, panel.y, panel.width, panel.height)
      .setOrigin(0, 0)
      .setDepth(1001)
      .setInteractive();
    onTap(zone, dismiss, "removed-reveal");
    const title = scene.add
      .text(
        panel.x + panel.width / 2,
        panel.y + pad,
        t(entry.zone === "collection" ? "tableChange.collection" : "tableChange.removed"),
        textStyle(typeRole.rowTitle, surface.paper.hex),
      )
      .setOrigin(0.5, 0)
      .setDepth(1002);
    fitText(title, panel.width - 2 * pad, typeRole.rowTitle.size);

    const art = cardArt(scene);
    const startX = Math.round(panel.x + (panel.width - rowWidth) / 2);
    const parts: (Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Alpha)[] = [];
    row.cards.forEach((left, index) => {
      const removal = entry.cards[index]!;
      const rect: Rect = {
        x: startX + left,
        y: panel.y + pad + titleHeight,
        width: cardWidth,
        height: cardHeight,
      };
      // A card removed from the game is not hidden information, even out of a hand or a deck, so every player sees its
      // face (FFG ruling, October 10, 2025, on Pirate Lackey; RRG 1.8 "Removed from the Game", p. 36, is silent). The
      // Collection is faceup by its cards' text (MC16 p. 10).
      const card = cardOf(game, removal.instanceId);
      const source = card ? artFor(card, defaultFaceFor(card)) : CARD_BACKS.player;
      const image = drawArt(scene, art.request(scene, source), rect, { fit: "cover" });
      const frame = scene.add.graphics().setDepth(1002);
      if (!image) fillCardShape(frame.fillStyle(surface.parchment.hex, 1), rect);
      strokeCardShape(frame.lineStyle(2, surface.paper.hex, 1), rect);
      if (exhibits) {
        const glass = drawExhibitCase(scene, rect, 1003);
        closeExhibit(scene, glass, null, rect.height * 0.4, now - entry.shownAt!, appSession().settings.reducedMotion);
      }
      if (image) {
        image.setDepth(1002);
        if (index >= entry.seen) parts.push(image);
      }
      if (card && !exhibits) {
        const name = scene.add
          .text(
            rect.x + rect.width / 2,
            rect.y + rect.height + 3,
            card.name,
            textStyle(typeRole.label, surface.paper.hex),
          )
          .setOrigin(0.5, 0)
          .setDepth(1003);
        fitText(
          name,
          Math.min(panel.width - 2 * pad, count === 1 ? panel.width - 2 * pad : cardWidth),
          typeRole.label.size,
        );
        if (owned) {
          const whose = scene.add
            .text(
              rect.x + rect.width / 2,
              rect.y + rect.height + 19,
              playerName(game, removal.playerId),
              textStyle(typeRole.label, surface.paper.hex),
            )
            .setOrigin(0.5, 0)
            .setDepth(1003);
          fitText(whose, count === 1 ? panel.width - 2 * pad : cardWidth, typeRole.label.size);
        }
      }
      if (card) {
        this.#plain.set(`removed:${removal.instanceId}`, { ...rect, cardId: removal.cardId });
        // The picture's own zone, so the hover popover is over the card and not the panel; a tap closes like any other.
        const own = scene.add
          .zone(rect.x, rect.y, rect.width, rect.height)
          .setOrigin(0, 0)
          .setDepth(1004)
          .setInteractive();
        onTap(own, dismiss, `removed-card:${removal.instanceId}`);
      }
    });
    if (exhibits) {
      const top = panel.y + pad + titleHeight + cardHeight + 8;
      for (const plaque of drawExhibitRows(
        scene,
        { x: panel.x + pad, y: top, width: panel.width - 2 * pad },
        labels,
        1002,
        short,
      ))
        closeExhibit(scene, plaque, null, 8, now - entry.shownAt - 300, appSession().settings.reducedMotion);
    }
    if (row.more) {
      const rect = {
        x: startX + row.more.x,
        y: panel.y + pad + titleHeight,
        width: REMOVED_MORE_W,
        height: cardHeight,
      };
      const tile = scene.add.graphics().setDepth(1002);
      tile.fillStyle(surface.parchment.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
      const words = scene.add
        .text(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
          t("mill.more", { count: row.more.count }).replace(" ", "\n"),
          { ...textStyle(typeRole.label, surface.ink.hex), align: "center" },
        )
        .setOrigin(0.5)
        .setDepth(1003);
      fitText(words, rect.width - 4, typeRole.label.size);
      const all = scene.add
        .zone(rect.x, rect.y, rect.width, rect.height)
        .setOrigin(0, 0)
        .setDepth(1004)
        .setInteractive({ useHandCursor: true });
      // Every card of the reveal in the pile view, as the mill strip's own tile does; the strip closes, the pile stays.
      onTap(
        all,
        () => {
          dismiss();
          if (!scene.scene.isActive(SCENES.pileView))
            scene.scene.launch(SCENES.pileView, {
              from: SCENES.board,
              name: title.text,
              ids: entry.cards.map((removal) => removal.instanceId),
            } satisfies PileViewData);
        },
        "removed-more",
      );
    }
    // From how long it has been up, so a redraw goes on with the fade.
    const faded = Math.min(1, (now - entry.shownAt) / REMOVED_FADE_MS);
    if (faded < 1 && !appSession().settings.reducedMotion)
      this.#flights.push(
        scene.tweens.add({
          targets: parts,
          alpha: { from: faded, to: 1 },
          duration: REMOVED_FADE_MS * (1 - faded),
        }),
      );

    this.#drawHover();
    return true;
  }

  /** The popover for the card faces this draw put over the table; none without one. */
  #drawHover(): void {
    if (this.#plain.size === 0) {
      this.#hover?.destroy();
      this.#hover = null;
      return;
    }
    const scene = this.#scene;
    this.#hover ??= new HoverPreview(scene, {
      hits: () => [],
      cardIds: () => this.#plain,
      area: (pointer) => screenHoverArea(scene, pointer),
      covers: replayCovers,
    });
    this.#hover.onDraw();
  }
}
