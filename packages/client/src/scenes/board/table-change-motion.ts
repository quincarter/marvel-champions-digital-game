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
import { cardOf, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { artFor, CARD_BACKS, defaultFaceFor } from "../../art/art-source.js";
import { cardArt, drawArt } from "../../art/card-art.js";
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import { accent, signal, surface, typeRole } from "../../tokens.js";
import { fillCardShape, strokeCardShape } from "../../ui/card-frame.js";
import { HoverPreview, screenHoverArea } from "../../ui/card-hover-preview.js";
import { onTap } from "../../ui/tap.js";
import { textStyle } from "../../ui/theme.js";
import { fitText } from "../../ui/widgets.js";
import type { HoverCardIdRect } from "../../view/card-hover.js";
import { CARD_ASPECT, type BoardLayout, type Rect } from "../../view/layout.js";
import { clampedProgress, lerp } from "../../view/motion-math.js";
import { peekTopClear } from "../../view/peek-banner.js";
import {
  FRESH_WATCH,
  quietRemovalsOf,
  watchTable,
  type HandOver,
  type Removal,
  type RemovalZone,
  type TableWatch,
} from "../../view/table-changes.js";
import { REMOVED_MORE_W, removedRow } from "../../view/removed-strip.js";
import { SCENES } from "../keys.js";
import type { PileViewData } from "../pile-view.js";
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

interface HandOverEntry {
  readonly handOver: HandOver;
  startedAt: number | null;
  /** Where each end was last drawn, for a holder that stops being drawn mid-flight. */
  from: Rect | null;
  to: Rect | null;
}

interface RevealEntry {
  readonly zone: RemovalZone;
  cards: readonly Removal[];
  shownAt: number | null;
}

/** What the last draw of each needs from the Board. */
export interface TableChangeView {
  readonly frame: BoardFrame;
  readonly layout: BoardLayout;
  /** False while a sheet or a full-screen villain phase covers the table. */
  readonly visible: boolean;
  readonly redraw: () => void;
}

export class TableChangeMotion {
  readonly #scene: Phaser.Scene;
  #watch: TableWatch = FRESH_WATCH;
  #quiet = new Set<InstanceId>();
  /** Whose ability resolved last, for a removal a later command brings (`quietRemovalsOf`). */
  #source: InstanceId | null = null;
  #handOvers: HandOverEntry[] = [];
  #reveals: RevealEntry[] = [];
  #flights: Phaser.Tweens.Tween[] = [];
  #poll: Phaser.Time.TimerEvent | null = null;
  #timers: Phaser.Time.TimerEvent[] = [];
  #hover: HoverPreview | null = null;
  #plain = new Map<string, HoverCardIdRect>();
  /** Durable records for the e2e: the animation itself is on screen for a moment. */
  #lastHandOver: { instanceId: InstanceId; from: InstanceId; to: InstanceId } | null = null;
  #lastRemoved: { instanceIds: readonly InstanceId[]; zone: RemovalZone } | null = null;

  constructor(scene: Phaser.Scene) {
    this.#scene = scene;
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
    this.#source = null;
    this.#handOvers = [];
    this.#reveals = [];
    this.#lastHandOver = null;
    this.#lastRemoved = null;
    this.#clearDrawn();
    this.#poll?.remove();
    this.#poll = null;
    this.#hover?.destroy();
    this.#hover = null;
  }

  /** A resumed villain phase replays what was already seen: nothing of it is told again. */
  muteUntilCaughtUp(): void {
    this.#watch = { ...this.#watch, muted: true };
  }

  /** Takes in a command's events: which of the cards they remove get no reveal (`quietRemovalsOf`). */
  land(events: readonly GameEvent[], game: GameState): void {
    const { quiet, source } = quietRemovalsOf(events, game, this.#source);
    this.#source = source;
    for (const id of quiet) this.#quiet.add(id);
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
      this.#handOvers = this.#handOvers.filter((entry) => entry.handOver.instanceId !== handOver.instanceId);
      this.#handOvers.push({ handOver, startedAt: null, from: null, to: null });
      this.#lastHandOver = { instanceId: handOver.instanceId, from: handOver.from, to: handOver.to };
    }
    for (const zone of ["removedFromGame", "collection"] as const) {
      const cards = told.filter((removal) => removal.zone === zone);
      if (cards.length === 0) continue;
      // One still waiting takes these in too, so several beats told late make one strip and not a queue of them.
      const waiting = this.#reveals.find((entry) => entry.zone === zone && entry.shownAt === null);
      if (waiting) waiting.cards = [...waiting.cards, ...cards];
      else this.#reveals.push({ zone, cards, shownAt: null });
      this.#lastRemoved = { instanceIds: cards.map((card) => card.instanceId), zone };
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

  /** Draws every live hand-over at its current moment. Called once per Board draw, over the table. */
  drawHandOvers(view: TableChangeView): void {
    this.#clearDrawn();
    const scene = this.#scene;
    const game = appSession().store.state.game;
    if (!game) return;
    const reduced = appSession().settings.reducedMotion;
    const now = scene.time.now;
    const lasts = reduced ? HAND_OVER_STILL_MS : HAND_OVER_FLIGHT_MS + HAND_OVER_FLASH_MS;
    // Covered part way through: it starts again once the table is back, so it is not spent unseen.
    if (!view.visible) for (const entry of this.#handOvers) entry.startedAt = null;
    this.#handOvers = this.#handOvers.filter((entry) => entry.startedAt === null || now - entry.startedAt < lasts);
    if (this.#handOvers.length === 0) return;
    if (!view.visible) {
      this.#wait(view.redraw);
      return;
    }
    for (const entry of this.#handOvers) {
      entry.from = holderRect(game, entry.handOver.from, view) ?? entry.from;
      entry.to = holderRect(game, entry.handOver.to, view) ?? entry.to;
      entry.startedAt ??= now;
      const elapsed = now - entry.startedAt;
      // The clock's end draws the table once more, which drops the flight or the highlight.
      const next = !reduced && elapsed < HAND_OVER_FLIGHT_MS ? HAND_OVER_FLIGHT_MS : lasts;
      this.#timers.push(scene.time.delayedCall(next - elapsed + 10, view.redraw));
      if (reduced || elapsed >= HAND_OVER_FLIGHT_MS) {
        if (entry.to) this.#flash(entry.to, reduced ? null : lasts - elapsed);
        continue;
      }
      this.#fly(game, entry, elapsed, view.layout.viewport);
    }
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

  /** The card in flight: it grows off the old holder, crosses at reading size and settles onto the new one. */
  #fly(game: GameState, entry: HandOverEntry, elapsed: number, viewport: Rect): void {
    const scene = this.#scene;
    const { instanceId } = entry.handOver;
    // A facedown attachment crosses as its back, unnamed.
    const card = game.instances[instanceId]?.faceup ? cardOf(game, instanceId) : undefined;
    const back = game.instances[instanceId]?.ownerId != null ? CARD_BACKS.player : CARD_BACKS.encounter;
    const width = Math.round(Math.max(100, Math.min(180, Math.min(viewport.width, viewport.height) * 0.3)));
    const height = Math.round(width / CARD_ASPECT);
    const local: Rect = { x: -width / 2, y: -height / 2, width, height };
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

    const image = drawArt(
      scene,
      cardArt(scene).request(scene, card ? artFor(card, defaultFaceFor(card)) : back),
      local,
      {
        fit: "cover",
      },
    );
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
    const container = scene.add.container(from.x, from.y, [...(image ? [image] : []), frame, name]).setDepth(995);

    const place = (at: number): void => {
      if (!container.active) return;
      const t01 = clampedProgress(at, HAND_OVER_FLIGHT_MS);
      // Ease in and out, so it lifts off and lands gently.
      const eased = t01 < 0.5 ? 2 * t01 * t01 : 1 - (-2 * t01 + 2) ** 2 / 2;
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
    // Covered part way through (one already dismissed stays dismissed): its hold starts again once the table is back.
    if (!view.visible) for (const entry of this.#reveals) if (entry.shownAt !== -Infinity) entry.shownAt = null;
    this.#reveals = this.#reveals.filter((entry) => entry.shownAt === null || now - entry.shownAt < REMOVED_HOLD_MS);
    const entry = this.#reveals[0];
    const game = appSession().store.state.game;
    if (!entry || !game || !view.visible) {
      this.#plain.clear();
      this.#hover?.destroy();
      this.#hover = null;
      if (entry && game) this.#wait(view.redraw);
      return entry !== undefined && game !== null;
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
    const nameHeight = owned ? 34 : 18;
    const count = entry.cards.length;
    const room = area.width - 2 * (pad + 6);
    const height0 = phone ? Math.min(128, area.height * 0.2) : Math.min(220, area.height * 0.28);
    const row = removedRow(count, room, height0);
    const { cardWidth, cardHeight, width: rowWidth } = row;
    const panelWidth = Math.round(Math.min(area.width - 12, Math.max(rowWidth, phone ? 230 : 300) + 2 * pad));
    const panel: Rect = {
      x: Math.round(area.x + (area.width - panelWidth) / 2),
      y: Math.round(area.y + peekTopClear(formFactor)),
      width: panelWidth,
      height: pad * 2 + titleHeight + cardHeight + nameHeight,
    };
    const dismiss = (): void => {
      entry.shownAt = -Infinity;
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
    this.#plain.clear();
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
      if (image) {
        image.setDepth(1002);
        parts.push(image);
      }
      if (card) {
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
        const owner = owned ? game.players.find((player) => player.playerId === removal.playerId) : undefined;
        if (owner) {
          const whose = scene.add
            .text(
              rect.x + rect.width / 2,
              rect.y + rect.height + 19,
              cardOf(game, owner.identity.instanceId)?.name ?? "",
              textStyle(typeRole.label, surface.paper.hex),
            )
            .setOrigin(0.5, 0)
            .setDepth(1003);
          fitText(whose, count === 1 ? panel.width - 2 * pad : cardWidth, typeRole.label.size);
        }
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

    this.#hover ??= new HoverPreview(scene, {
      hits: () => [],
      cardIds: () => this.#plain,
      area: (pointer) => screenHoverArea(scene, pointer),
    });
    this.#hover.onDraw();
    return true;
  }
}

/**
 * Where a holder is drawn: its own panel or chip, else the zone it lives in. Null when nothing of it is on screen
 * (another phone tab).
 */
function holderRect(game: GameState, id: InstanceId, view: TableChangeView): Rect | null {
  const drawn = view.frame.hitRects.get(id) ?? view.frame.focusRects.get(`card:${id}`);
  if (drawn) return drawn;
  const { zones } = view.layout;
  const perspectiveId = appSession().store.state.perspectiveId;
  const owner = game.players.find((player) => player.identity.instanceId === id || player.playArea.includes(id));
  if (owner && !game.instances[id]?.engagedWith) return owner.playerId === perspectiveId ? zones.me : zones.team;
  return zones.enemies;
}
