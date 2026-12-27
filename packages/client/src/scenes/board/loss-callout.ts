/**
 * Draws the loss countdown callouts (`view/loss-callout.ts`, issue #1343): a strip under the title bar, like the
 * mill reveal's, with the cards that moved toward a loss (or how much was added), the card whose text loses the game,
 * how far the loss is and, one or two from it, a warning in the danger color. Not modal: a tap on the strip closes it,
 * a tap, click or long press on a card opens Inspect on it, and it closes itself after its hold. Held while a sheet or
 * the villain-phase walkthrough covers the table, so it is seen when the table is.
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
import { artFor, artLanguageNow, defaultFaceFor } from "../../art/art-source.js";
import { localizedNameOf } from "../../view/card-names.js";
import { shownNameOf } from "../../view/pile-cell.js";
import { cardArt, drawArt } from "../../art/card-art.js";
import { gameDeps } from "../../content/game-deps.js";
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import { accent, signal, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import { onTap } from "../../ui/tap.js";
import { bindHoldTarget } from "../../ui/hold-target.js";
import { SCENES } from "../keys.js";
import { HoverPreview, screenHoverArea, type HoverCardHit } from "../../ui/card-hover-preview.js";
import type { HoverCardIdRect } from "../../view/card-hover.js";
import { fitText } from "../../ui/widgets.js";
import { faceOf } from "../../view/board-model.js";
import { formFactorFor, type Rect } from "../../view/layout.js";
import {
  lossCalloutHoldMs,
  lossCalloutHost,
  lossCalloutLayout,
  lossCalloutLines,
  lossCalloutHovers,
  lossCalloutsFrom,
  lossCalloutsWanted,
  mergeLossCallouts,
  reconcileLossCallout,
  type LossCallout,
  type LossCalloutCard,
  type LossCalloutWords,
} from "../../view/loss-callout.js";
import { peekTopClear } from "../../view/peek-banner.js";
import { fillCardShape, strokeCardShape } from "../../ui/card-frame.js";
import { replayCovers } from "../../view/replay-cover.js";
import { closeExhibit, drawExhibitCase, drawExhibitRows, exhibitRowsHeight } from "../../ui/exhibit-case.js";
import { COLLECTION_AREA } from "../../view/table-changes.js";
import { museumExhibit } from "./scenery/museum-mount.js";

/** Below this height (a phone held sideways) the museum labels keep to one line. */
const SHORT_SCREEN = 500;

/** The danger red the callout warns in, one or two cards from the loss. */
const DANGER = accent.heroRed.hex;

const wordsNow = (): LossCalloutWords => ({
  underOne: t("lossCallout.underOne"),
  underMany: t("lossCallout.underMany"),
  intoOne: t("lossCallout.intoOne"),
  intoMany: t("lossCallout.intoMany"),
  victoryOne: t("lossCallout.victoryOne"),
  victoryMany: t("lossCallout.victoryMany"),
  inPlayOne: t("lossCallout.inPlayOne"),
  inPlayMany: t("lossCallout.inPlayMany"),
  leftPlayOne: t("lossCallout.leftPlayOne"),
  leftPlayMany: t("lossCallout.leftPlayMany"),
  countersOnOne: t("lossCallout.countersOnOne"),
  countersOnMany: t("lossCallout.countersOnMany"),
  countersOffOne: t("lossCallout.countersOffOne"),
  countersOffMany: t("lossCallout.countersOffMany"),
  damage: t("lossCallout.damage"),
  threat: t("lossCallout.threat"),
  count: t("lossCallout.count"),
  countDown: t("lossCallout.countDown"),
  countDownNone: t("lossCallout.countDownNone"),
  lastOne: t("lossCallout.lastOne"),
  lastFew: t("lossCallout.lastFew"),
  leftPlayLastOne: t("lossCallout.leftPlayLastOne"),
  leftPlayLastFew: t("lossCallout.leftPlayLastFew"),
  countersOffLastOne: t("lossCallout.countersOffLastOne"),
  countersOffLastFew: t("lossCallout.countersOffLastFew"),
  fewerLastOne: t("lossCallout.fewerLastOne"),
  fewerLastFew: t("lossCallout.fewerLastFew"),
  sentBy: t("lossCallout.sentBy"),
});

export class LossCalloutStrip {
  readonly #scene: Phaser.Scene;
  /**
   * Oldest first; a callout's clock starts once it is on screen, and starts again if something covers it. One entry per
   * countdown: a later step of the same countdown joins its entry, so none is lost however many come at once.
   */
  #queue: { callout: LossCallout; shownAt: number | null }[] = [];
  /** The countdowns as the last state had them, to compare the next against; null until a state has been seen. */
  #before: readonly LossCountdown[] | null = null;
  /** The state `#before` was read from: whose faces the player could see before the next command. */
  #beforeGame: GameState | null = null;
  #poll: Phaser.Time.TimerEvent | null = null;
  #hover: HoverPreview | null = null;
  #hits: HoverCardHit[] = [];
  /** Where the callout stands in this draw, for what is placed over the table after it; null with none up. */
  panel: Rect | null = null;
  /** Seen cards now lying facedown, hovered by the card id their move named (`lossCalloutHovers`). */
  #plain: ReadonlyMap<string, HoverCardIdRect> = new Map();
  /** Every callout queued, for the e2e: a callout is on screen for a moment, a record is not. */
  readonly #log: { readonly headline: string; readonly detail: string; readonly near: boolean }[] = [];

  constructor(scene: Phaser.Scene) {
    this.#scene = scene;
  }

  reset(): void {
    this.#log.length = 0;
    this.#queue = [];
    this.#before = null;
    this.#beforeGame = null;
    this.#poll?.remove();
    this.#poll = null;
    this.#hits = [];
    this.#plain = new Map();
    this.#hover?.destroy();
    this.#hover = null;
  }

  /**
   * The mill reveal has the strip's slot this draw: nothing of the callout stays hoverable under it, and one already
   * showing starts its hold again once it is back, so it is not spent under the mill.
   */
  yieldSlot(): void {
    this.panel = null;
    this.#hits = [];
    this.#plain = new Map();
    this.#hover?.destroy();
    this.#hover = null;
    // Turned off in Settings while the mill had the slot: what waits goes all the same.
    if (!appSession().settings.lossCallouts) this.#queue = [];
    const entry = this.#queue[0];
    if (entry && entry.shownAt !== null && entry.shownAt !== -Infinity) entry.shownAt = null;
  }

  /** Debug-only (`__mcBoardDebug.lossCallouts`, e2e): every callout queued so far, as its two lines read. */
  debugLog(): readonly { readonly headline: string; readonly detail: string; readonly near: boolean }[] {
    return this.#log.map((entry) => ({ ...entry }));
  }

  /**
   * Debug-only (e2e): what the callout on screen can be hovered by, the game cards (`hits`, by instance) and the seen
   * cards now facedown (`plain`, by the card id their move named), and the key of the popover showing.
   */
  debugHovers(): {
    readonly hits: readonly { readonly id: string; readonly rect: Rect }[];
    readonly plain: readonly { readonly key: string; readonly cardId: string; readonly rect: Rect }[];
    readonly shown: string | null;
  } {
    const rectOf = (r: Rect): Rect => ({ x: r.x, y: r.y, width: r.width, height: r.height });
    return {
      hits: this.#hits.map((hit) => ({ id: hit.id, rect: rectOf(hit.rect) })),
      plain: [...this.#plain].map(([key, entry]) => ({ key, cardId: entry.cardId, rect: rectOf(entry) })),
      shown: this.#hover?.shownKey ?? null,
    };
  }

  /**
   * A fresh state landed: compares its countdowns with the last state's and queues a callout for each that moved toward
   * the loss. The countdowns are kept either way, so a switch turned back on compares against the game as it is.
   */
  land(events: readonly GameEvent[], game: GameState): void {
    const after = game.outcome !== null ? [] : lossCountdowns(game, gameDeps());
    const before = this.#before;
    const beforeGame = this.#beforeGame;
    this.#before = after;
    this.#beforeGame = game;
    if (!lossCalloutsWanted(appSession().settings.lossCallouts, game.outcome !== null)) return;
    const shownBefore = (id: InstanceId): boolean =>
      beforeGame !== null && beforeGame.instances[id] !== undefined && faceVisible(beforeGame, id);
    this.queue(lossCalloutsFrom(events, before, after, shownBefore), game);
  }

  /** Takes `game`'s countdowns as the ones the next command is compared against, queueing nothing (an undo). */
  rebase(game: GameState): void {
    this.#before = game.outcome !== null ? [] : lossCountdowns(game, gameDeps());
    this.#beforeGame = game;
  }

  /** Queues `callouts`, each joining a waiting callout about the same countdown when there is one. */
  queue(callouts: readonly LossCallout[], game: GameState): void {
    if (callouts.length === 0) return;
    const words = wordsNow();
    for (const callout of callouts) {
      const lines = lossCalloutLines(callout, (id) => this.#nameOf(game, id, callout), words);
      this.#log.push({ ...lines, near: callout.near });
      const waiting = this.#queue.find((entry) => entry.callout.key === callout.key && entry.shownAt !== -Infinity);
      if (waiting) {
        waiting.callout = mergeLossCallouts(waiting.callout, callout);
        // Its text changed: one on screen holds its full time again.
        if (waiting.shownAt !== null) waiting.shownAt = null;
      } else this.#queue.push({ callout, shownAt: null });
    }
  }

  /** A moved card's name, or "a facedown card" for one nobody saw face up. */
  #nameOf(game: GameState, id: InstanceId, callout: LossCallout): string {
    const moved = callout.moved.find((card) => card.instanceId === id);
    if (moved && !moved.seen && !faceVisible(game, id)) return t("lossCallout.facedownCard");
    // A seen card is named by the id its own move carried while it was face up, not by what the table now shows.
    if (moved?.seen) return localizedNameOf(moved.cardId, artLanguageNow()) ?? game.cardPool[moved.cardId]?.name ?? "?";
    return shownNameOf(game, id) || "?";
  }

  /** The oldest callout, or a check back shortly while the table is covered. */
  draw(area: Rect, visible: boolean, redraw: () => void): void {
    const scene = this.#scene;
    const now = scene.time.now;
    this.panel = null;
    // Turned off in Settings: what waits goes too, and nothing shows (#1346 review).
    if (!appSession().settings.lossCallouts) this.#queue = [];
    this.#queue = this.#queue.filter(
      (entry) => entry.shownAt === null || now - entry.shownAt < lossCalloutHoldMs(entry.callout),
    );
    const game = appSession().store.state.game;
    // The count as it stands now, not as it stood when the callout was queued: a card may have gone in or come out
    // since, or the loss condition stopped. A callout that no longer applies is dropped (#1346 review).
    if (game && this.#queue.length > 0) {
      const countdowns = lossCountdowns(game, gameDeps());
      this.#queue = this.#queue.flatMap((queued) => {
        const callout = reconcileLossCallout(queued.callout, countdowns);
        if (callout === null) return [];
        queued.callout = callout;
        return [queued];
      });
    }
    const entry = this.#queue[0];
    if (!entry || !game) {
      this.#plain = new Map();
      this.#hits = [];
      this.#hover?.destroy();
      this.#hover = null;
      if (!game) this.#queue = [];
      return;
    }
    if (!visible) {
      this.#hits = [];
      this.#plain = new Map();
      // Covered after it showed: its hold starts again once the table is back, so a sheet cannot use it up (#1346).
      if (entry.shownAt !== null && entry.shownAt !== -Infinity) entry.shownAt = null;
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
    const formFactor = formFactorFor(scene.scale.gameSize.width, scene.scale.gameSize.height);
    const phone = formFactor === "phone" || formFactor === "phoneLandscape";
    // The card whose text loses, then the card that sent the cards (Collector), then the card an amount is kept on
    // when that is another card (the growth counters on Atlas, for Grow Invulnerable).
    const host = lossCalloutHost(callout);
    const why = [
      callout.countdownInstanceId,
      ...(callout.causeInstanceId ? [callout.causeInstanceId] : []),
      ...(host !== null && callout.pile.kind !== "tucked" && host !== callout.countdownInstanceId ? [host] : []),
    ];
    const layout = lossCalloutLayout(
      area,
      peekTopClear({ x: 0, y: 0, width: scene.scale.gameSize.width, height: scene.scale.gameSize.height }),
      callout.moved.length,
      why.length,
      phone,
    );
    const dismiss = (): void => {
      entry.shownAt = -Infinity;
      redraw();
    };
    const tone = callout.near ? DANGER : signal.caution.hex;

    // In the Collector's museum a card put into The Collection goes on display (#1682): a case closes over its picture
    // and its label drops in under the strip's own lines, which say what they always did.
    const labels =
      callout.pile.kind === "scenarioArea" && callout.pile.name === COLLECTION_AREA
        ? callout.moved.flatMap((card) => museumExhibit(game, card.instanceId) ?? [])
        : [];
    const short = scene.scale.gameSize.height < SHORT_SCREEN;
    const panel: Rect =
      labels.length > 0
        ? { ...layout.panel, height: layout.panel.height + exhibitRowsHeight(labels.length, short) + 8 }
        : layout.panel;
    const still = appSession().settings.reducedMotion;
    const elapsed = now - entry.shownAt;
    this.panel = panel;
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

    const art = cardArt(scene);
    const drawCard = (instanceId: InstanceId, rect: Rect, outline: number, moved?: LossCalloutCard): void => {
      const card = cardOf(game, instanceId);
      // A card every player saw in play shows its face though it now lies facedown; any other shows what the pile does.
      const face = moved?.seen ? defaultFaceFor(card) : faceOf(game, instanceId);
      const image = drawArt(scene, art.request(scene, artFor(card, face)), rect, { fit: "cover" });
      const frame = scene.add.graphics().setDepth(1002);
      if (!image) fillCardShape(frame.fillStyle(surface.parchment.hex, 1), rect);
      strokeCardShape(frame.lineStyle(2, outline, 1), rect);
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
        .setInteractive({ useHandCursor: true });
      // A click, tap, long press or right-click opens Inspect, showing a card's face only where the callout does: a
      // seen card now facedown by the id its move carried, any other as the table has it (one nobody saw stays hidden).
      // Opened by id, it is marked as from the game, so a scenario played blind masks its unreached stages (#1344).
      const openInspect = (): void => {
        if (moved?.seen && !faceVisible(game, instanceId) && moved.cardId)
          scene.scene.launch(SCENES.inspect, {
            card: { cardId: moved.cardId, face: defaultFaceFor(card), fromGame: true },
          });
        else scene.scene.launch(SCENES.inspect, { instanceId });
      };
      bindHoldTarget(scene, zone, {
        key: `loss-callout-card:${instanceId}`,
        onTap: openInspect,
        onInspect: openInspect,
      });
    };
    const plaques =
      labels.length > 0
        ? drawExhibitRows(
            scene,
            { x: panel.x + 6, y: layout.panel.y + layout.panel.height, width: panel.width - 12 },
            labels,
            1002,
            short,
          )
        : [];
    callout.moved.forEach((card, index) => {
      const rect = layout.moved[index];
      if (!rect) return;
      drawCard(card.instanceId, rect, surface.paper.hex, card);
      if (labels.length === 0) return;
      const glass = drawExhibitCase(scene, rect, 1003);
      closeExhibit(scene, glass, null, rect.height * 0.4, elapsed, still);
    });
    for (const plaque of plaques) closeExhibit(scene, plaque, null, 8, elapsed - 300, still);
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
    // The arrow: the moved cards go to the card that counts them. No moved cards, no arrow.
    const arrow = layout.arrow;
    const midY = arrow.y + arrow.height / 2;
    const arrows = scene.add
      .graphics()
      .setDepth(1002)
      .setVisible(arrow.width > 0);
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

    // A seen card now lying facedown hovers by its card id; the game's own popover would keep it hidden.
    const hovers = lossCalloutHovers(
      callout,
      layout.moved,
      why.flatMap((id, index) => (layout.why[index] ? [{ ...layout.why[index]!, id }] : [])),
      (id) => faceVisible(game, id),
    );
    this.#hits = [...hovers.hits];
    this.#plain = hovers.plain;
    this.#hover ??= new HoverPreview(scene, {
      hits: () => this.#hits,
      cardIds: () => this.#plain,
      area: (pointer) => screenHoverArea(scene, pointer),
      covers: replayCovers,
    });
    this.#hover.onDraw();
  }
}
