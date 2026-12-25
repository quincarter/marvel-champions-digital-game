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
import { faceOf } from "../../view/board-model.js";
import type { Rect } from "../../view/layout.js";
import {
  ALARM_OPENING_MS,
  alarmOpening,
  exhibitCountLine,
  exhibitLabel,
  ExhibitLedger,
  exhibitReturns,
  hasAlarm,
  inMuseum,
  museumLight,
  type ExhibitGallery,
  type ExhibitLabel,
  type MuseumLight,
} from "../../view/museum-model.js";
import { COLLECTION_AREA } from "../../view/table-changes.js";
import { resumedGame } from "../../view/team-up-model.js";

/** How long a case stands open over a card that has left the museum. */
const RETURN_MS = 900;
const CARD_ASPECT = 0.716;
const TEXTURE = 256;
/** How far into the screen the light reaches, as a share of each side. */
const REACH = 0.17;

const ledger = new ExhibitLedger();
/** The games whose alarm has opened: once each, however often the Board is left and come back to. */
const sounded = new Set<string>();

const gameKeyOf = (state: SessionState): string | null =>
  state.config ? (state.gameId ?? state.liveGid ?? `${state.config.scenarioId}:${state.config.seed}`) : null;

/** A card's museum label in the game on the table, or null outside the museum. */
export function museumExhibit(game: GameState, id: InstanceId): ExhibitLabel | null {
  return inMuseum(appSession().store.state.config?.scenarioId) ? exhibitLabel(game, id, ledger.numberOf(id)) : null;
}

/** The Collection's gallery for the pile view, or null for any other area or game. */
export function museumGallery(
  game: GameState,
  areaName: string,
  ids: readonly InstanceId[],
  limit: number | null,
): ExhibitGallery | null {
  if (areaName !== COLLECTION_AREA || !inMuseum(appSession().store.state.config?.scenarioId)) return null;
  const labels = Object.fromEntries(ids.map((id) => [id, exhibitLabel(game, id, ledger.numberOf(id))]));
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

interface Returned {
  readonly instanceId: InstanceId;
  readonly label: ExhibitLabel;
  readonly facedown: boolean;
  startedAt: number | null;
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

  constructor(scene: Phaser.Scene, replay: boolean) {
    this.#scene = scene;
    this.#replay = replay;
  }

  /** Call for each new state, with the state before it (null on the first this Board sees). */
  observe(state: SessionState, before: GameState | null): void {
    const { game, config } = state;
    const key = gameKeyOf(state);
    if (!game || !config || key === null || !inMuseum(config.scenarioId)) return;
    const back = state.version < this.#version;
    ledger.observe({
      game: key,
      version: state.version,
      events: state.lastEvents,
      history: state.resumedHistory,
      shown: game.scenarioAreas?.[COLLECTION_AREA] ?? [],
    });
    this.#version = state.version;
    if (back || state.resumedHistory.length > 0) this.#returns = [];
    else if (before)
      for (const instanceId of exhibitReturns(state.lastEvents))
        this.#returns.push({
          instanceId,
          label: exhibitLabel(before, instanceId, ledger.numberOf(instanceId)),
          facedown: before.instances[instanceId]?.faceup === false,
          startedAt: null,
        });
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
  debug(): { readonly light: { readonly key: string; readonly alpha: number } | null; readonly sounding: boolean } {
    const image = this.#light?.image;
    return { light: image ? { key: image.texture.key, alpha: image.alpha } : null, sounding: this.sounding };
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

  /** Call every frame; does nothing once the opening is over. */
  tick(deltaMs: number, covered: () => boolean, redraw: () => void): void {
    if (this.#alarm === null || covered()) return;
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
   * on a card that has just left the museum.
   */
  drawOver(view: {
    readonly slot: Rect | null;
    readonly tableWindow: Rect;
    readonly visible: boolean;
    readonly redraw: () => void;
  }): void {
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

  #drawReturn(view: { readonly tableWindow: Rect; readonly visible: boolean; readonly redraw: () => void }): void {
    const scene = this.#scene;
    const now = scene.time.now;
    this.#returns = this.#returns.filter((entry) => entry.startedAt === null || now - entry.startedAt < RETURN_MS);
    const entry = this.#returns[0];
    const game = appSession().store.state.game;
    if (!entry || !game || !view.visible) return;
    if (entry.startedAt === null) {
      entry.startedAt = now;
      scene.time.delayedCall(RETURN_MS + 20, view.redraw);
    }
    const elapsed = now - entry.startedAt;
    const { tableWindow } = view;
    const width = Math.round(Math.max(96, Math.min(150, Math.min(tableWindow.width, tableWindow.height) * 0.3)));
    const height = Math.round(width / CARD_ASPECT);
    const rect: Rect = {
      x: Math.round(tableWindow.x + (tableWindow.width - width) / 2),
      y: Math.round(tableWindow.y + Math.max(8, (tableWindow.height - height) / 2 - PLAQUE_HEIGHT)),
      width,
      height,
    };
    const card = cardOf(game, entry.instanceId);
    const source = entry.facedown || !card ? CARD_BACKS.player : artFor(card, faceOf(game, entry.instanceId));
    const image = drawArt(scene, cardArt(scene).request(scene, source), rect, { fit: "cover" });
    const parts: Phaser.GameObjects.GameObject[] = [];
    if (image) parts.push(image.setDepth(996));
    else {
      const blank = scene.add.graphics().setDepth(996);
      fillCardShape(blank.fillStyle(surface.parchment.hex, 1), rect);
      parts.push(blank);
    }
    const glass = drawExhibitCase(scene, rect, 997);
    const plaqueWidth = Math.max(width + 24, 190);
    const plaque = drawPlaque(
      scene,
      { x: rect.x + (width - plaqueWidth) / 2, y: rect.y + height + 10, width: plaqueWidth, height: PLAQUE_HEIGHT },
      entry.label,
      997,
    );
    // The case opens: the glass lifts off the card and goes, and the label with it. Still, it stands open.
    const open = (at: number): void => {
      if (!glass.active) return;
      const part = Math.min(1, at / RETURN_MS);
      const lifted = Math.min(1, part / 0.6);
      glass.setPosition(0, -height * 0.45 * (1 - (1 - lifted) ** 2)).setAlpha(1 - Math.max(0, part - 0.4) / 0.6);
      const fade = 1 - Math.max(0, part - 0.75) / 0.25;
      plaque.setAlpha(fade);
      for (const each of parts) (each as Phaser.GameObjects.Image).setAlpha(fade);
    };
    if (appSession().settings.reducedMotion) glass.setPosition(0, -height * 0.45);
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
