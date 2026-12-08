/**
 * Draws the loss-pile callouts (`view/loss-callout.ts`, issue #1343): a strip under the title bar, like the mill reveal's,
 * with the cards that went toward a loss, the card whose text loses the game, how many cards are left and, one or two
 * cards from the loss, a warning in the danger color. Not modal: a tap closes it, and it closes itself after its hold.
 * Held while a sheet or the villain-phase walkthrough covers the table, so it is seen when the table is.
 */
import type Phaser from "phaser";
import {
  cardOf,
  faceVisible,
  lossCountdowns,
  type GameEvent,
  type GameState,
  type InstanceId,
  type LossCountdown,
} from "@mc/engine";
import { artFor, defaultFaceFor } from "../../art/art-source.js";
import { cardArt, drawArt } from "../../art/card-art.js";
import { gameDeps } from "../../content/game-deps.js";
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import { accent, signal, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import { onTap } from "../../ui/tap.js";
import { HoverPreview, screenHoverArea, type HoverCardHit } from "../../ui/card-hover-preview.js";
import { fitText } from "../../ui/widgets.js";
import { faceOf } from "../../view/board-model.js";
import { formFactorFor, type Rect } from "../../view/layout.js";
import {
  lossCalloutHoldMs,
  lossCalloutLayout,
  lossCalloutLines,
  lossCalloutsFrom,
  mayGrowLossPile,
  type LossCallout,
  type LossCalloutCard,
  type LossCalloutWords,
} from "../../view/loss-callout.js";
import { peekTopClear } from "../../view/peek-banner.js";

/** The danger red the callout warns in, one or two cards from the loss. */
const DANGER = accent.heroRed.hex;

const wordsNow = (): LossCalloutWords => ({
  underOne: t("lossCallout.underOne"),
  underMany: t("lossCallout.underMany"),
  intoOne: t("lossCallout.intoOne"),
  intoMany: t("lossCallout.intoMany"),
  count: t("lossCallout.count"),
  lastOne: t("lossCallout.lastOne"),
  lastFew: t("lossCallout.lastFew"),
  sentBy: t("lossCallout.sentBy"),
});

export class LossCalloutStrip {
  readonly #scene: Phaser.Scene;
  /** Oldest first; a callout's clock starts once it is on screen. At most the last three wait. */
  #queue: { readonly callout: LossCallout; shownAt: number | null }[] = [];
  #poll: Phaser.Time.TimerEvent | null = null;
  #hover: HoverPreview | null = null;
  #hits: HoverCardHit[] = [];
  /** Every callout queued, for the e2e: a callout is on screen for a moment, a record is not. */
  readonly #log: { readonly headline: string; readonly detail: string; readonly near: boolean }[] = [];

  constructor(scene: Phaser.Scene) {
    this.#scene = scene;
  }

  reset(): void {
    this.#log.length = 0;
    this.#queue = [];
    this.#poll?.remove();
    this.#poll = null;
    this.#hits = [];
    this.#hover?.destroy();
    this.#hover = null;
  }

  /**
   * The mill reveal has the strip's slot this draw: nothing of the callout stays hoverable under it, and one already
   * showing starts its hold again once it is back, so it is not spent under the mill.
   */
  yieldSlot(): void {
    this.#hits = [];
    this.#hover?.destroy();
    this.#hover = null;
    const entry = this.#queue[0];
    if (entry && entry.shownAt !== null && entry.shownAt !== -Infinity) entry.shownAt = null;
  }

  /** Debug-only (`__mcBoardDebug.lossCallouts`, e2e): every callout queued so far, as its two lines read. */
  debugLog(): readonly { readonly headline: string; readonly detail: string; readonly near: boolean }[] {
    return this.#log.map((entry) => ({ ...entry }));
  }

  /**
   * A fresh state landed: queues a callout for each loss pile its events grew. The countdowns are only worked out when a
   * card went under another card or into a scenario area, so an ordinary command costs one scan of its events.
   */
  land(events: readonly GameEvent[], game: GameState): void {
    if (!appSession().settings.lossCallouts || game.outcome || !mayGrowLossPile(events)) return;
    this.queue(events, lossCountdowns(game, gameDeps()), game);
  }

  /** Queues the callouts `events` make against `countdowns` (`land`, and the e2e hook with a pile's count set). */
  queue(events: readonly GameEvent[], countdowns: readonly LossCountdown[], game: GameState): void {
    const callouts = lossCalloutsFrom(events, countdowns);
    if (callouts.length === 0) return;
    const words = wordsNow();
    for (const callout of callouts) {
      const lines = lossCalloutLines(callout, (id) => this.#nameOf(game, id, callout), words);
      this.#log.push({ ...lines, near: callout.near });
    }
    this.#queue = [...this.#queue, ...callouts.map((callout) => ({ callout, shownAt: null }))].slice(-3);
  }

  /** A moved card's name, or "a facedown card" for one nobody saw face up. */
  #nameOf(game: GameState, id: InstanceId, callout: LossCallout): string {
    const moved = callout.moved.find((card) => card.instanceId === id);
    if (moved && !moved.seen && !faceVisible(game, id)) return t("lossCallout.facedownCard");
    return cardOf(game, id)?.name ?? "?";
  }

  /** The oldest callout, or a check back shortly while the table is covered. */
  draw(area: Rect, visible: boolean, redraw: () => void): void {
    const scene = this.#scene;
    const now = scene.time.now;
    this.#queue = this.#queue.filter(
      (entry) => entry.shownAt === null || now - entry.shownAt < lossCalloutHoldMs(entry.callout),
    );
    const entry = this.#queue[0];
    const game = appSession().store.state.game;
    if (!entry || !game) {
      this.#hits = [];
      this.#hover?.destroy();
      this.#hover = null;
      if (!game) this.#queue = [];
      return;
    }
    if (!visible) {
      this.#hits = [];
      if (this.#poll === null)
        this.#poll = scene.time.delayedCall(400, () => {
          this.#poll = null;
          redraw();
        });
      return;
    }
    const { callout } = entry;
    if (entry.shownAt === null) {
      entry.shownAt = now;
      scene.time.delayedCall(lossCalloutHoldMs(callout) + 20, redraw);
    }
    const formFactor = formFactorFor(area.width, area.height);
    const phone = formFactor === "phone" || formFactor === "phoneLandscape";
    const why = callout.causeInstanceId
      ? [callout.countdownInstanceId, callout.causeInstanceId]
      : [callout.countdownInstanceId];
    const layout = lossCalloutLayout(area, peekTopClear(formFactor), callout.moved.length, why.length, phone);
    const dismiss = (): void => {
      entry.shownAt = -Infinity;
      redraw();
    };
    const tone = callout.near ? DANGER : signal.caution.hex;

    const { panel } = layout;
    const g = scene.add.graphics().setDepth(1000);
    g.fillStyle(surface.ink.hex, 0.95).fillRect(panel.x, panel.y, panel.width, panel.height);
    g.lineStyle(callout.near ? 4 : 2, tone, 1).strokeRect(panel.x, panel.y, panel.width, panel.height);
    const panelZone = scene.add
      .zone(panel.x, panel.y, panel.width, panel.height)
      .setOrigin(0, 0)
      .setDepth(1001)
      .setInteractive();
    onTap(panelZone, dismiss, "loss-callout");

    const lines = lossCalloutLines(callout, (id) => this.#nameOf(game, id, callout), wordsNow());
    const headline = scene.add
      .text(layout.headline.x, layout.headline.y, lines.headline, textStyle(typeRole.rowTitle, surface.paper.hex))
      .setDepth(1002);
    fitText(headline, layout.headline.width, typeRole.rowTitle.size);
    const detail = scene.add
      .text(layout.detail.x, layout.detail.y, lines.detail, textStyle(typeRole.label, tone))
      .setDepth(1002);
    fitText(detail, layout.detail.width, typeRole.label.size);

    const hits: HoverCardHit[] = [];
    const art = cardArt(scene);
    const drawCard = (instanceId: InstanceId, rect: Rect, outline: number, moved?: LossCalloutCard): void => {
      const card = cardOf(game, instanceId);
      // A card every player saw in play shows its face though it now lies facedown; any other shows what the pile does.
      const face = moved?.seen ? defaultFaceFor(card) : faceOf(game, instanceId);
      const image = drawArt(scene, art.request(scene, artFor(card, face)), rect, { fit: "cover" });
      const frame = scene.add.graphics().setDepth(1002);
      if (!image) frame.fillStyle(surface.parchment.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
      frame.lineStyle(2, outline, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
      if (image) image.setDepth(1002);
      else if (card) {
        const name = scene.add
          .text(rect.x + 2, rect.y + 2, this.#nameOf(game, instanceId, callout), {
            ...textStyle(typeRole.label, surface.ink.hex),
            wordWrap: { width: rect.width - 4 },
          })
          .setDepth(1003);
        fitText(name, rect.width - 4, typeRole.label.size);
      }
      const zone = scene.add
        .zone(rect.x, rect.y, rect.width, rect.height)
        .setOrigin(0, 0)
        .setDepth(1004)
        .setInteractive();
      onTap(zone, dismiss, `loss-callout-card:${instanceId}`);
      // The hover shows a card's face only where the callout does.
      if (moved === undefined || moved.seen || faceVisible(game, instanceId)) hits.push({ id: instanceId, rect });
    };
    callout.moved.forEach((card, index) => {
      const rect = layout.moved[index];
      if (rect) drawCard(card.instanceId, rect, surface.paper.hex, card);
    });
    if (layout.more) {
      const text = scene.add
        .text(layout.more.x + layout.more.width / 2, layout.more.y + layout.more.height / 2, `+${layout.moreCount}`, {
          ...textStyle(typeRole.label, surface.paper.hex),
          align: "center",
        })
        .setOrigin(0.5)
        .setDepth(1003);
      fitText(text, layout.more.width, typeRole.label.size);
    }
    // The arrow: the moved cards go to the card that counts them.
    const arrow = layout.arrow;
    const midY = arrow.y + arrow.height / 2;
    const arrows = scene.add.graphics().setDepth(1002);
    arrows.lineStyle(3, tone, 1).lineBetween(arrow.x + 4, midY, arrow.x + arrow.width - 6, midY);
    arrows
      .fillStyle(tone, 1)
      .fillTriangle(
        arrow.x + arrow.width - 2,
        midY,
        arrow.x + arrow.width - 9,
        midY - 6,
        arrow.x + arrow.width - 9,
        midY + 6,
      );
    why.forEach((id, index) => {
      const rect = layout.why[index];
      if (rect) drawCard(id, rect, index === 0 ? tone : surface.paper.hex);
    });

    this.#hits = hits;
    this.#hover ??= new HoverPreview(scene, {
      hits: () => this.#hits,
      area: (pointer) => screenHoverArea(scene, pointer),
    });
    this.#hover.onDraw();
  }
}
