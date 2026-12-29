/**
 * The board's mount for tonight's title card (#1682): a show coming on the air puts its card up in the title bar's log
 * line, and the show's genre then tints the table's edges until another starts. It only reads the game and nothing in it
 * takes a press. `view/scenery/title-card.ts` decides.
 */
import type Phaser from "phaser";
import type { GameState } from "@mc/engine";
import { appSession } from "../../../session.js";
import type { SessionState } from "../../../store/session-store.js";
import { accent, signal, statHue, status, surface, typeRole, type Token, type TypeSpec } from "../../../tokens.js";
import { textStyle } from "../../../ui/theme.js";
import { fitText } from "../../../ui/widgets.js";
import type { Rect } from "../../../view/layout.js";
import { bareSpot } from "../../../view/scenery/bare-spot.js";
import { oneCommandOn, shownClock } from "../../../view/scenery/step.js";
import {
  showOnAir,
  showStarted,
  STILL_TITLE_MS,
  television,
  TITLE_MS,
  titleCardText,
  type Genre,
  type Show,
} from "../../../view/scenery/title-card.js";
import { resumedGame } from "../../../view/team-up-model.js";
import { SCENES } from "../../keys.js";
import { gameKeyOf } from "../story-mount.js";
import { edgeGlow } from "./edge-glow.js";
import { tableOf, underSheet } from "./standing-ground.js";
import type { SceneryOverView, TableScenery } from "./table-scenery.js";

const GENRE_COLOR: Readonly<Record<Genre, Token>> = {
  crime: statHue.sch,
  fantasy: status.confused,
  horror: accent.redDeep,
  sciFi: statHue.rec,
  sitcom: signal.caution,
  western: status.tough,
};

/** How far into the screen the tint reaches, as a share of each side, and how strong it is at the very edge. */
const REACH = 0.14;
const TINT = 0.45;
/** The card where there is no log line, on bare ground: best first. */
const CARD_SIZES = [
  { width: 320, height: 52 },
  { width: 240, height: 46 },
  { width: 170, height: 40 },
  { width: 130, height: 34 },
];
/** From this width the card reads across. */
const WIDE = 500;
/** The most a card stands over its log line, above and below together. */
const GROW = 12;
/** On an upright phone the line has a row of its own, with the bar's buttons just above: it keeps to the row. */
const ROW_GROW = 4;

/** Games whose opening show has had its card: once each, however often the Board is left and come back to. */
const premiered = new Set<string>();

/** The tint's picture, to the genre's colour at the edges. */
function tintTexture(scene: Phaser.Scene, genre: Genre): string {
  const { hex } = GENRE_COLOR[genre];
  const rgb = `${(hex >> 16) & 255}, ${(hex >> 8) & 255}, ${hex & 255}`;
  return edgeGlow(scene, `mojo-tint-${genre}`, rgb, REACH, 0.4);
}

interface Card {
  readonly show: Show;
  /** The game it premieres in, noted as it starts: a card left queued comes up on the next visit. */
  readonly key: string;
  /** How long it has been in sight. */
  elapsed: number;
}

export class BoardTitleCardMount implements TableScenery {
  readonly #scene: Phaser.Scene;
  readonly #replay: boolean;
  #card: Card | null = null;
  #version = -1;
  #tint: Genre | null = null;
  #drawn: { readonly rect: Rect; readonly set: Phaser.GameObjects.Container; readonly title: string } | null = null;

  constructor(scene: Phaser.Scene, replay: boolean) {
    this.#scene = scene;
    this.#replay = replay;
  }

  observe(state: SessionState, before: GameState | null): void {
    const { game, config } = state;
    if (!game || !config) return;
    const forward = oneCommandOn(this.#version, state);
    this.#version = state.version;
    const key = gameKeyOf(state)!;
    if (!before) {
      // A new game whose setup put a show on the air; not a replay, a resumed save or a watcher joining mid-game.
      const show = showOnAir(game);
      const fresh = !this.#replay && state.resumedHistory.length === 0 && !resumedGame(state) && game.round <= 1;
      if (show && fresh && !premiered.has(key)) this.#card = { show, key, elapsed: 0 };
      // A replay marks nothing: the game's own opening is still to be played.
      else if (show && !this.#replay) premiered.add(key);
      return;
    }
    if (!forward) {
      this.#card = null;
      return;
    }
    const show = showStarted(before, game);
    if (!show) return;
    this.#card = { show, key, elapsed: 0 };
  }

  /** The story line waits: on a phone it stands in the same log line. */
  get opening(): boolean {
    return this.#card !== null;
  }

  /** A card a band was drawn over. */
  get stalled(): boolean {
    return this.#card !== null && this.#card.elapsed > 0 && this.#drawn === null;
  }

  get keepClear(): Rect | null {
    return this.#drawn?.rect ?? null;
  }

  debug(): {
    readonly tint: Genre | null;
    readonly playing: number | null;
    readonly card: Rect | null;
    readonly title: string | null;
  } {
    const playing = this.#card?.elapsed ?? null;
    return { tint: this.#tint, playing, card: this.keepClear, title: this.#drawn?.title ?? null };
  }

  /** The show's tint, one still picture under everything on the table. */
  drawUnder(viewport: Rect, game: GameState | null): void {
    this.#tint = (game && showOnAir(game)?.genre) ?? null;
    if (!this.#tint) return;
    this.#scene.add
      .image(viewport.x, viewport.y, tintTexture(this.#scene, this.#tint))
      .setOrigin(0, 0)
      .setDisplaySize(viewport.width, viewport.height)
      .setAlpha(TINT);
  }

  /** Starts on a free table; from then on it runs exactly while it is drawn. */
  tick(deltaMs: number, covered: () => boolean, redraw: () => void): void {
    const card = this.#card;
    if (!card) return;
    const first = card.elapsed === 0;
    const next = shownClock(card.elapsed, deltaMs, {
      mayStart: first && !covered(),
      // A Team-Up splash comes over the table without a redraw.
      drawn: this.#drawn !== null && !this.#scene.scene.isActive(SCENES.teamUpSplash),
    });
    if (next === card.elapsed) return;
    card.elapsed = next;
    premiered.add(card.key);
    if (next >= (appSession().settings.reducedMotion ? STILL_TITLE_MS : TITLE_MS)) {
      this.#card = null;
      this.#drawn = null;
      redraw();
    } else if (first) redraw();
    else this.#play();
  }

  drawOver(view: SceneryOverView): void {
    this.#drawn = null;
    const card = this.#card;
    const game = appSession().store.state.game;
    if (!card || card.elapsed === 0 || !game || !view.visible) return;
    // With no log line the card stands on the table, which a sheet hides: it waits there.
    if (!view.slot && underSheet(view, tableOf(this.#scene, view).viewport)) return;
    const rect = this.#place(view);
    // Nowhere to stand: the card is over, so that nothing waits for it.
    if (!rect) {
      this.#card = null;
      return;
    }
    const scene = this.#scene;
    const text = titleCardText(game, card.show);
    const color = GENRE_COLOR[card.show.genre].hex;
    const { width, height } = rect;
    const g = scene.add.graphics();
    g.fillStyle(surface.void.hex, 1).fillRect(-width / 2, -height / 2, width, height);
    // The set's colour bars at both ends, and its scan lines.
    const bar = Math.max(3, Math.min(8, width * 0.02));
    for (const [at, tone] of [color, surface.paper.hex, color].entries()) {
      g.fillStyle(tone, 1).fillRect(-width / 2 + at * bar, -height / 2, bar, height);
      g.fillRect(width / 2 - (at + 1) * bar, -height / 2, bar, height);
    }
    g.lineStyle(3, color, 1).strokeRect(-width / 2, -height / 2, width, height);
    const lines = scene.add.graphics();
    for (let y = -height / 2 + 2; y < height / 2; y += 3)
      lines.fillStyle(surface.void.hex, 0.22).fillRect(-width / 2, y, width, 1);

    const room = width - 6 * bar - 12;
    const word = (words: string, size: number, spec: TypeSpec, fit: number) => {
      const made = scene.add.text(0, 0, words, textStyle({ ...spec, size }, surface.paper.hex)).setOrigin(0.5);
      fitText(made, fit, size);
      return made;
    };
    // A wide line sets the three side by side. A narrow one has room for two: the show over its stars.
    const wide = width >= WIDE;
    const titleSize = wide ? Math.round(height * 0.66) : Math.min(24, Math.max(15, Math.round(height * 0.5)));
    const small = wide ? 11 : height >= 38 ? 10 : 8;
    const side = room * 0.29;
    const title = word(text.title, titleSize, typeRole.barTitle, wide ? room - 2 * side - 16 : room);
    // The show's name stands off the screen on its genre's colour.
    title.setShadow(2, 2, GENRE_COLOR[card.show.genre].css, 0, false, true);
    const starring = word(text.starring, small, typeRole.label, wide ? side : room);
    const parts: Phaser.GameObjects.Text[] = [title, starring];
    if (wide) {
      const at = (room - side) / 2;
      starring.setX(at);
      // The night over the genre: one line would run into the show's name.
      const kicker = word(text.kicker.replace(" · ", "\n"), small, typeRole.label, side).setAlign("center");
      parts.push(kicker.setX(-at));
    } else {
      // Both whole inside the frame: the show's name gives up size before anything is clipped.
      const most = height - 8 - starring.height;
      if (title.height > most) title.setFontSize(Math.floor((titleSize * most) / title.height));
      let top = -(title.height + starring.height) / 2;
      for (const part of parts) {
        part.setY(top + part.height / 2);
        top += part.height;
      }
    }
    const set = scene.add.container(rect.x + width / 2, rect.y + height / 2, [g, ...parts, lines]).setDepth(1001);
    this.#drawn = { rect, set, title: text.title };
    this.#play();
  }

  /** In the title bar's log line, a little taller where the bar allows; on bare ground where there is no line. */
  #place(view: SceneryOverView): Rect | null {
    const { slot, viewport } = view;
    if (slot) {
      const most = slot.width > viewport.width * 0.8 ? ROW_GROW : GROW;
      const grow = Math.min(most, Math.max(0, 48 - slot.height));
      const y = Math.max(viewport.y + 2, slot.y - grow / 2);
      return { x: slot.x, y, width: slot.width, height: slot.height + grow };
    }
    const anchor = { x: viewport.x + viewport.width / 2, y: viewport.y };
    const table = tableOf(this.#scene, view);
    const taken = [...view.taken(), ...view.ground().reserved, ...table.docked];
    return bareSpot({ viewport: table.viewport, taken, panels: [] }, CARD_SIZES, anchor)?.rect ?? null;
  }

  #play(): void {
    const set = this.#drawn?.set;
    if (!set?.active || !this.#card) return;
    const { height, alpha } = television(this.#card.elapsed, appSession().settings.reducedMotion);
    set.setScale(1, height).setAlpha(alpha);
  }
}
