/**
 * The board's mount for the Collector's museum (#1682): the alarm light under Escape the Museum's table, its one
 * opening, and the case that opens when a card comes back out of The Collection. It only reads the game; nothing is
 * dispatched and nothing here takes a press. `view/museum-model.ts` decides, `ui/exhibit-case.ts` draws the cases.
 *
 * The light is one static picture under everything on the table: no card or button is drawn under it, and once the
 * opening is over it costs one quad a frame and no code.
 */
import type Phaser from "phaser";
import { cardOf, mainSchemeStageCount, type GameState, type InstanceId } from "@mc/engine";
import { artFor, CARD_BACKS } from "../../art/art-source.js";
import { cardArt, drawArt } from "../../art/card-art.js";
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import type { SessionState } from "../../store/session-store.js";
import { accent, surface, typeRole } from "../../tokens.js";
import { drawExhibitCase, drawPlaque, PLAQUE_HEIGHT } from "../../ui/exhibit-case.js";
import { fillCardShape } from "../../ui/card-frame.js";
import { textStyle } from "../../ui/theme.js";
import { fitText } from "../../ui/widgets.js";
import { hoverSlotOf, type HoverCardIdRect } from "../../view/card-hover.js";
import { faceOf } from "../../view/board-model.js";
import type { Rect } from "../../view/layout.js";
import {
  ALARM_OPENING_MS,
  alarmOpening,
  exhibitCountLine,
  exhibitLabel,
  exhibitNumbers,
  exhibitReturns,
  hasAlarm,
  inMuseum,
  liveLog,
  museumLight,
  replayLogAfter,
  returnSpot,
  type ExhibitGallery,
  type ExhibitLabel,
  type MuseumLight,
  type ReplayLog,
} from "../../view/museum-model.js";
import { COLLECTION_AREA } from "../../view/table-changes.js";
import { resumedGame } from "../../view/team-up-model.js";

/** How long a returning card stands with its case opening; long enough for its hover popover to come up. */
const RETURN_MS = 1400;
/** How far the case lifts off the card, as a share of the card's height. */
const LIFT = 0.3;
/** The room around a returning card for its case's frame. */
const FRAME = 8;
const CARD_ASPECT = 0.716;
const TEXTURE = 256;
/** How far into the screen the light reaches, as a share of each side. */
const REACH = 0.17;

/**
 * A replay's log as far as the table on screen, or null in a game being played (whose log the store keeps). Kept here
 * so a Board that restarts goes on from it; a seek and a reopened replay bring the whole log again.
 */
let replayLog: (ReplayLog & { readonly game: string }) | null = null;
/** The games whose alarm has opened: once each, however often the Board is left and come back to. */
const sounded = new Set<string>();

const gameKeyOf = (state: SessionState): string | null =>
  state.config ? (state.gameId ?? state.liveGid ?? `${state.config.scenarioId}:${state.config.seed}`) : null;

/** The exhibit numbers for the cards now on display (`shown`), read from the game's log. */
function numbersFor(shown: readonly InstanceId[]): (id: InstanceId) => number | null {
  const { state } = appSession().store;
  const of = [replayLog?.events, state.creationEvents, state.commandTrail, state.lastEvents, state.version, shown];
  if (!numbered || of.some((part, index) => part !== numbered!.of[index]))
    numbered = { of, numberOf: exhibitNumbers(replayLog?.events ?? liveLog(state), shown) };
  return numbered.numberOf;
}
/** The last answer, for as long as what it was read from stands: every draw asks, once a card. */
let numbered: { readonly of: readonly unknown[]; readonly numberOf: (id: InstanceId) => number | null } | null = null;

const shownIn = (game: GameState): readonly InstanceId[] => game.scenarioAreas?.[COLLECTION_AREA] ?? [];

/** A card's museum label in the game on the table, or null outside the museum. */
export function museumExhibit(game: GameState, id: InstanceId): ExhibitLabel | null {
  return inMuseum(appSession().store.state.config?.scenarioId)
    ? exhibitLabel(game, id, numbersFor(shownIn(game))(id))
    : null;
}

/** The Collection's gallery for the pile view, or null for any other area or game. */
export function museumGallery(
  game: GameState,
  areaName: string,
  ids: readonly InstanceId[],
  limit: number | null,
): ExhibitGallery | null {
  if (areaName !== COLLECTION_AREA || !inMuseum(appSession().store.state.config?.scenarioId)) return null;
  // The area's own order, not the gallery's (newest first).
  const numberOf = numbersFor(shownIn(game));
  const labels = Object.fromEntries(ids.map((id) => [id, exhibitLabel(game, id, numberOf(id))]));
  return { labels, countLine: exhibitCountLine(ids.length, limit) };
}

/** The light's picture: clear in the middle, deepening to `color` at the edges. Made once, then reused. */
function lightTexture(scene: Phaser.Scene, tone: MuseumLight["tone"]): string {
  const key = `museum-light-${tone}`;
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, TEXTURE, TEXTURE)!;
  const context = texture.context;
  const color = tone === "alarm" ? "215, 20, 35" : "255, 236, 190";
  const depth = TEXTURE * REACH;
  // One gradient down each edge; where two meet, the corner is a little deeper.
  for (const [x, y, width, height, x0, y0, x1, y1] of [
    [0, 0, TEXTURE, depth, 0, 0, 0, depth],
    [0, TEXTURE - depth, TEXTURE, depth, 0, TEXTURE, 0, TEXTURE - depth],
    [0, 0, depth, TEXTURE, 0, 0, depth, 0],
    [TEXTURE - depth, 0, depth, TEXTURE, TEXTURE, 0, TEXTURE - depth, 0],
  ] as const) {
    const gradient = context.createLinearGradient(x0, y0, x1, y1);
    gradient.addColorStop(0, `rgba(${color}, 1)`);
    gradient.addColorStop(0.45, `rgba(${color}, 0.45)`);
    gradient.addColorStop(1, `rgba(${color}, 0)`);
    context.fillStyle = gradient;
    context.fillRect(x, y, width, height);
  }
  texture.refresh();
  return key;
}

const LABEL_WIDTH = 170;

/** The ground a returning card `card` wide takes, with its label under it, beside it (short ground) or left off. */
function returnSize(card: number, label: "under" | "beside" | "none") {
  const picture = Math.ceil((card / CARD_ASPECT) * (1 + LIFT));
  const width =
    label === "beside" ? card + 8 + LABEL_WIDTH : label === "under" ? Math.max(card + 24, LABEL_WIDTH) : card;
  const height = label === "under" ? picture + 10 + PLAQUE_HEIGHT : picture;
  return { width: width + 2 * FRAME, height: height + 2 * FRAME, card, label };
}

/** Best first: a big card over its label, then side by side where the ground is short, and the card alone last. */
const RETURN_SIZES = [
  ...[120, 96].map((card) => returnSize(card, "under")),
  ...[96, 76, 60].map((card) => returnSize(card, "beside")),
  ...[76, 60].map((card) => returnSize(card, "under")),
  returnSize(44, "beside"),
  ...[60, 44].map((card) => returnSize(card, "none")),
];

/** What drawing the returning card needs from the Board. */
interface ReturnView {
  readonly viewport: Rect;
  /** The Collection's pile as drawn, null when it is not. */
  readonly pile: Rect | null;
  /** Every card and control on the table, and the bars. */
  readonly taken: () => readonly Rect[];
  readonly visible: boolean;
  readonly redraw: () => void;
}

interface Returned {
  readonly instanceId: InstanceId;
  readonly label: ExhibitLabel;
  readonly facedown: boolean;
  startedAt: number | null;
  /** Where it stands, kept while the screen and the pile stay as they were. */
  spot?: { readonly at: string; readonly found: ReturnType<typeof returnSpot<(typeof RETURN_SIZES)[number]>> };
}

export class BoardMuseumMount {
  readonly #scene: Phaser.Scene;
  readonly #replay: boolean;
  #returns: Returned[] = [];
  #version = -1;
  /** The opening's clock; null when this game has none left to play. */
  #alarm: number | null = null;
  #light: { readonly image: Phaser.GameObjects.Image; readonly level: number; readonly viewport: Rect } | null = null;
  #lettering: Phaser.GameObjects.Container | null = null;
  /** The returning card as drawn this time: its ground to keep clear, and its picture for the hover popover. */
  #returned: { readonly ground: Rect; readonly hover: ReadonlyMap<string, HoverCardIdRect> } | null = null;

  constructor(scene: Phaser.Scene, replay: boolean) {
    this.#scene = scene;
    this.#replay = replay;
    if (!replay) replayLog = null;
  }

  /** Call for each new state, with the state before it (null on the first this Board sees). */
  observe(state: SessionState, before: GameState | null): void {
    const { game, config } = state;
    const key = gameKeyOf(state);
    if (!game || !config || key === null || !inMuseum(config.scenarioId)) return;
    const back = state.version < this.#version;
    if (this.#replay) replayLog = { game: key, ...replayLogAfter(replayLog?.game === key ? replayLog : null, state) };
    this.#version = state.version;
    if (back || state.resumedHistory.length > 0) this.#returns = [];
    else if (before) {
      const numberOf = numbersFor(shownIn(before));
      for (const instanceId of exhibitReturns(state.lastEvents))
        this.#returns.push({
          instanceId,
          label: exhibitLabel(before, instanceId, numberOf(instanceId)),
          facedown: before.instances[instanceId]?.faceup === false,
          startedAt: null,
        });
    }
    // A new game only: not a replay, a resumed save, a watcher joining mid-game or an undo back to the start.
    const fresh = !this.#replay && state.resumedHistory.length === 0 && !resumedGame(state) && game.round <= 1;
    if (!hasAlarm(config.scenarioId) || sounded.has(key)) return;
    sounded.add(key);
    if (fresh && !appSession().settings.reducedMotion) this.#alarm = 0;
  }

  /** True while the alarm's opening has still to play or is playing: the battle's first line waits for it. */
  get sounding(): boolean {
    return this.#alarm !== null;
  }

  /** Headless click-through hook only. */
  debug(): {
    readonly light: { readonly key: string; readonly alpha: number } | null;
    readonly sounding: boolean;
    readonly returning: Rect | null;
  } {
    const image = this.#light?.image;
    const light = image ? { key: image.texture.key, alpha: image.alpha } : null;
    return { light, sounding: this.sounding, returning: this.returnGround };
  }

  /** The light, drawn first of all on the table so that everything else is over it. */
  drawLight(viewport: Rect, game: GameState | null): void {
    this.#light = null;
    this.#lettering = null;
    if (!game || !hasAlarm(appSession().store.state.config?.scenarioId)) return;
    const light = museumLight(game.mainScheme.stageIndex, mainSchemeStageCount(game));
    const image = this.#scene.add.image(viewport.x, viewport.y, lightTexture(this.#scene, light.tone)).setOrigin(0, 0);
    image.setDisplaySize(viewport.width, viewport.height);
    this.#light = { image, level: light.alpha, viewport };
    this.#applyOpening();
  }

  /** Where the returning card stands, for what is placed after it (the story line). */
  get returnGround(): Rect | null {
    return this.#returned?.ground ?? null;
  }

  /** The returning card's picture, for the board's hover popover. Empty for a facedown card. */
  hoverCards(): ReadonlyMap<string, HoverCardIdRect> {
    return this.#returned?.hover ?? new Map();
  }

  /** Call every frame; does nothing once the opening is over. Reduced motion switched on ends the opening. */
  tick(deltaMs: number, covered: () => boolean, redraw: () => void): void {
    if (this.#alarm === null) return;
    if (appSession().settings.reducedMotion) {
      this.#alarm = null;
      redraw();
      return;
    }
    if (covered()) return;
    // The first frame in sight draws the lettering.
    const first = this.#alarm === 0;
    this.#alarm += Math.max(1, deltaMs);
    if (this.#alarm >= ALARM_OPENING_MS) {
      this.#alarm = null;
      redraw();
    } else if (first) redraw();
    else this.#applyOpening();
  }

  #applyOpening(): void {
    const light = this.#light;
    if (!light) return;
    const elapsed = this.#alarm ?? ALARM_OPENING_MS;
    const { sweep, alpha } = alarmOpening(elapsed, light.level, false);
    const { image } = light;
    image.setAlpha(alpha);
    if (sweep >= 1) image.setCrop();
    else image.setCrop(0, 0, TEXTURE * sweep, TEXTURE);
    // The lettering comes up with the light and leaves as it settles.
    const left = ALARM_OPENING_MS - elapsed;
    this.#lettering?.setAlpha(Math.min(1, elapsed / 500, left / 600));
  }

  /**
   * Over the table: the alarm's lettering while it opens, in the title bar's log line (`slot`), and the case opening
   * on a card that has just left the museum, on ground no card or control stands on (`taken`).
   */
  drawOver(view: ReturnView & { readonly slot: Rect | null }): void {
    this.#drawLettering(view.slot);
    this.#drawReturn(view);
  }

  #drawLettering(slot: Rect | null): void {
    if (this.#alarm === null || this.#alarm === 0 || !this.#light) return;
    const { viewport } = this.#light;
    const rect = slot ?? { x: viewport.width / 2 - 80, y: 4, width: 160, height: 34 };
    const scene = this.#scene;
    const text = scene.add
      .text(0, 0, t("museum.alarm"), textStyle(typeRole.barTitle, surface.paper.hex))
      .setOrigin(0.5)
      .setLetterSpacing(4);
    fitText(text, rect.width - 24, typeRole.barTitle.size);
    const width = Math.min(rect.width, text.width + 40);
    const height = Math.max(26, Math.min(36, rect.height));
    const plate = scene.add.graphics();
    plate.fillStyle(accent.heroRed.hex, 1).fillRect(-width / 2, -height / 2, width, height);
    plate.lineStyle(3, surface.paper.hex, 1).strokeRect(-width / 2, -height / 2, width, height);
    this.#lettering = scene.add
      .container(rect.x + rect.width / 2, Math.max(height / 2 + 2, rect.y + rect.height / 2), [plate, text])
      .setDepth(1001);
    this.#applyOpening();
  }

  #drawReturn(view: ReturnView): void {
    this.#returned = null;
    const scene = this.#scene;
    const now = scene.time.now;
    this.#returns = this.#returns.filter((entry) => entry.startedAt === null || now - entry.startedAt < RETURN_MS);
    const entry = this.#returns[0];
    const game = appSession().store.state.game;
    if (!entry || !game || !view.visible) return;
    if (entry.startedAt === null) {
      entry.startedAt = now;
      // Drawn again when it goes, so its hover popover goes with it.
      scene.time.delayedCall(RETURN_MS + 20, view.redraw);
    }
    const at = JSON.stringify([view.viewport, view.pile]);
    if (entry.spot?.at !== at) {
      const found = returnSpot({
        viewport: view.viewport,
        // Beside the pile; where the pile is not drawn (a phone's other tab), under the title bar.
        anchor: view.pile ?? { x: view.viewport.x + view.viewport.width / 2, y: view.viewport.y, width: 0, height: 0 },
        sizes: RETURN_SIZES,
        taken: view.taken(),
      });
      entry.spot = { at, found };
    }
    const spot = entry.spot.found;
    // No bare ground at all: the pile's count says it left.
    if (!spot) return;
    const elapsed = now - entry.startedAt;
    const { card: width, label } = spot.size;
    const height = Math.round(width / CARD_ASPECT);
    const rect: Rect = {
      x: Math.round(spot.rect.x + (label === "beside" ? FRAME : (spot.rect.width - width) / 2)),
      y: Math.round(spot.rect.y + FRAME + height * LIFT),
      width,
      height,
    };
    const card = cardOf(game, entry.instanceId);
    const face = faceOf(game, entry.instanceId);
    const source = entry.facedown || !card ? CARD_BACKS.player : artFor(card, face);
    const image = drawArt(scene, cardArt(scene).request(scene, source), rect, { fit: "cover" });
    const parts: Phaser.GameObjects.GameObject[] = [];
    if (image) parts.push(image.setDepth(996));
    else {
      const blank = scene.add.graphics().setDepth(996);
      fillCardShape(blank.fillStyle(surface.parchment.hex, 1), rect);
      parts.push(blank);
    }
    const glass = drawExhibitCase(scene, rect, 997);
    const under = { x: spot.rect.x + FRAME, y: rect.y + height + 10, width: spot.rect.width - 2 * FRAME };
    const beside = { x: rect.x + width + 8, y: rect.y + (height - PLAQUE_HEIGHT) / 2, width: LABEL_WIDTH };
    const plaque =
      label === "none"
        ? null
        : drawPlaque(scene, { ...(label === "under" ? under : beside), height: PLAQUE_HEIGHT }, entry.label, 997);
    const cardId = game.instances[entry.instanceId]?.cardId;
    const hover = new Map<string, HoverCardIdRect>();
    if (!entry.facedown && cardId) hover.set(hoverSlotOf(cardId, "museum-return"), { ...rect, cardId, face });
    this.#returned = { ground: spot.rect, hover };
    // The case opens: the glass lifts off the card and goes, and the label with it. Still, it stands open.
    const open = (at: number): void => {
      if (!glass.active) return;
      const part = Math.min(1, at / RETURN_MS);
      const lifted = Math.min(1, part / 0.5);
      glass.setPosition(0, -height * LIFT * (1 - (1 - lifted) ** 2)).setAlpha(1 - Math.max(0, part - 0.4) / 0.5);
      const fade = 1 - Math.max(0, part - 0.8) / 0.2;
      plaque?.setAlpha(fade);
      for (const each of parts) (each as Phaser.GameObjects.Image).setAlpha(fade);
    };
    if (appSession().settings.reducedMotion) glass.setPosition(0, -height * LIFT);
    else {
      open(elapsed);
      scene.tweens.addCounter({
        from: elapsed,
        to: RETURN_MS,
        duration: Math.max(1, RETURN_MS - elapsed),
        onUpdate: (tween) => open(tween.getValue() ?? RETURN_MS),
      });
    }
  }
}
