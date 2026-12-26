/**
 * The board's mount for the Gauntlet's lights (#1682): six sockets on bare ground at the table's top edge, one per
 * Infinity Stone, each with its own cut and lit while its Stone is in play. `view/scenery/gauntlet.ts` decides. The row
 * is one picture per state, drawn once; nothing here runs between redraws but a Stone's one flare as it arrives.
 */
import type Phaser from "phaser";
import { cardId } from "@mc/content";
import type { GameState } from "@mc/engine";
import { artLanguageNow } from "../../../art/art-source.js";
import { drawnDensity } from "../../../platform/screen-settings.js";
import { appSession } from "../../../session.js";
import type { SessionState } from "../../../store/session-store.js";
import { signal, surface, typeRole } from "../../../tokens.js";
import { textStyle } from "../../../ui/theme.js";
import { localizedNameOf } from "../../../view/card-names.js";
import type { Rect } from "../../../view/layout.js";
import { Arrivals } from "../../../view/scenery/arrivals.js";
import { SpotKeeper } from "../../../view/scenery/bare-spot.js";
import { gauntletView, litStones, STONES, type GauntletView, type StoneShape } from "../../../view/scenery/gauntlet.js";
import { liveVersionOf } from "./live-version.js";
import { standingGround } from "./standing-ground.js";
import type { SceneryOverView, TableScenery } from "./table-scenery.js";

const FLARE_MS = 1100;
/** Room around the plate for the glow of a full row. */
const PAD = 5;

interface Size {
  readonly width: number;
  readonly height: number;
  readonly columns: number;
  /** A socket's cell, and its radius within it. */
  readonly cell: number;
  readonly radius: number;
  /** The room under each socket for its name; none where the row is too small for names. */
  readonly nameRoom: number;
}

function size(columns: number, cell: number, radius: number, nameRoom = 0): Size {
  const rows = 6 / columns;
  const rowHeight = radius * 2 + 4 + nameRoom;
  return {
    columns,
    cell,
    radius,
    nameRoom,
    width: columns * cell + 2 * (PAD + 4),
    height: rows * rowHeight + 2 * (PAD + 3),
  };
}

/** Best first: named, then ever smaller rows, with two rows of three where a row does not fit. */
function sizesFor(language: string): readonly Size[] {
  // A Spanish name ("Gema de la Realidad") takes three lines where an English one takes two.
  const room = language === "en" ? 24 : 34;
  return [
    size(6, 72, 19, room),
    size(6, 58, 18, room),
    size(6, 52, 18, room),
    size(6, 44, 19),
    size(6, 34, 15),
    size(6, 30, 13),
    size(6, 26, 11),
    size(3, 40, 17),
    size(3, 28, 12),
    size(6, 19, 8),
    size(3, 20, 8),
  ];
}

const css = (color: number, alpha = 1): string =>
  `rgba(${(color >> 16) & 255}, ${(color >> 8) & 255}, ${color & 255}, ${alpha})`;

const SIDES: Record<Exclude<StoneShape, "circle">, { readonly sides: number; readonly turn: number }> = {
  triangle: { sides: 3, turn: 0 },
  diamond: { sides: 4, turn: 0 },
  square: { sides: 4, turn: Math.PI / 4 },
  pentagon: { sides: 5, turn: 0 },
  hexagon: { sides: 6, turn: Math.PI / 6 },
};

function gemPath(context: CanvasRenderingContext2D, shape: StoneShape, x: number, y: number, radius: number): void {
  context.beginPath();
  if (shape === "circle") context.arc(x, y, radius * 0.88, 0, Math.PI * 2);
  else {
    const { sides, turn } = SIDES[shape];
    // A triangle's middle sits low in its circle.
    const middle = shape === "triangle" ? y + radius * 0.15 : y;
    const reach = shape === "triangle" ? radius * 1.15 : radius;
    for (let corner = 0; corner < sides; corner++) {
      const angle = turn - Math.PI / 2 + (corner * Math.PI * 2) / sides;
      const narrow = shape === "diamond" ? 0.72 : 1;
      context.lineTo(x + Math.cos(angle) * reach * narrow, middle + Math.sin(angle) * reach);
    }
    context.closePath();
  }
}

const socketCentre = (at: Size, index: number): { x: number; y: number } => ({
  x: PAD + 4 + (index % at.columns) * at.cell + at.cell / 2,
  y: PAD + 3 + Math.floor(index / at.columns) * (at.radius * 2 + 4 + at.nameRoom) + at.radius + 2,
});

/** The row's picture for one state, made once and reused. */
function rowTexture(scene: Phaser.Scene, view: GauntletView, at: Size): string {
  const density = drawnDensity();
  const lit = view.sockets.map((socket) => (socket.lit ? 1 : 0)).join("");
  const key = `gauntlet-${at.columns}x${at.cell}x${at.radius}+${at.nameRoom}-${lit}-${density}`;
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, Math.ceil(at.width * density), Math.ceil(at.height * density))!;
  const context = texture.context;
  context.scale(density, density);
  const gold = signal.caution.hex;

  context.beginPath();
  context.roundRect(PAD, PAD, at.width - 2 * PAD, at.height - 2 * PAD, 9);
  if (view.all) {
    context.shadowColor = css(gold);
    context.shadowBlur = PAD * 2 * density;
  }
  context.fillStyle = css(surface.ink.hex);
  context.fill();
  context.lineWidth = view.all ? 3 : 1.5;
  context.strokeStyle = css(gold, view.all ? 1 : 0.55);
  context.stroke();
  context.shadowBlur = 0;
  if (view.all) {
    const wash = context.createLinearGradient(0, PAD, 0, at.height - PAD);
    wash.addColorStop(0, css(gold, 0.5));
    wash.addColorStop(1, css(gold, 0.15));
    context.fillStyle = wash;
    context.fill();
  }

  view.sockets.forEach((socket, index) => {
    const { x, y } = socketCentre(at, index);
    const r = at.radius;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fillStyle = socket.lit ? css(socket.color, 0.3) : css(0x000000, 0.6);
    context.fill();
    context.lineWidth = Math.max(1, r * 0.12);
    context.strokeStyle = css(gold, socket.lit ? 1 : 0.35);
    context.stroke();
    if (socket.lit) {
      // Rays as well as colour: a lit socket reads in greyscale.
      context.lineWidth = Math.max(1, r * 0.1);
      context.strokeStyle = css(surface.paper.hex);
      for (let ray = 0; ray < 8; ray++) {
        const angle = Math.PI / 8 + (ray * Math.PI) / 4;
        context.beginPath();
        context.moveTo(x + Math.cos(angle) * r * 0.82, y + Math.sin(angle) * r * 0.82);
        context.lineTo(x + Math.cos(angle) * r * 1.04, y + Math.sin(angle) * r * 1.04);
        context.stroke();
      }
      const shine = context.createRadialGradient(x - r * 0.2, y - r * 0.25, 0, x, y, r * 0.75);
      shine.addColorStop(0, "#ffffff");
      shine.addColorStop(0.35, css(socket.color));
      shine.addColorStop(1, css(socket.color));
      gemPath(context, socket.shape, x, y, r * 0.68);
      context.fillStyle = shine;
      context.fill();
      context.lineWidth = Math.max(1, r * 0.1);
      context.strokeStyle = css(surface.ink.hex);
      context.setLineDash([]);
      context.stroke();
    } else {
      gemPath(context, socket.shape, x, y, r * 0.6);
      context.lineWidth = Math.max(1, r * 0.09);
      context.strokeStyle = css(surface.paper.hex, 0.45);
      context.setLineDash([Math.max(2, r * 0.22), Math.max(1.5, r * 0.14)]);
      context.stroke();
      context.setLineDash([]);
    }
  });
  texture.refresh();
  return key;
}

function flareTexture(scene: Phaser.Scene, color: number): string {
  const key = `gauntlet-flare-${color}`;
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, 128, 128)!;
  const context = texture.context;
  // A comic burst: sharp points in the Stone's colour round a white middle.
  context.beginPath();
  for (let point = 0; point < 24; point++) {
    const angle = (point * Math.PI) / 12;
    const reach = point % 2 === 0 ? 64 : 30;
    context.lineTo(64 + Math.cos(angle) * reach, 64 + Math.sin(angle) * reach);
  }
  context.closePath();
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.4, css(color));
  gradient.addColorStop(1, css(color, 0.75));
  context.fillStyle = gradient;
  context.fill();
  texture.refresh();
  return key;
}

/** Each Stone's printed name in the card language. */
function namesOf(game: GameState): ReadonlyMap<string, string> {
  return new Map(
    STONES.map(({ cardId: code }) => {
      const id = cardId(code);
      return [code, localizedNameOf(id, artLanguageNow()) ?? game.cardPool[id]?.name ?? ""];
    }),
  );
}

/** A Stone's name as it stands under its socket, wrapped to the cell. */
function nameText(scene: Phaser.Scene, name: string, at: Size): Phaser.GameObjects.Text {
  return scene.add
    .text(0, 0, name, textStyle(typeRole.label, surface.paper.hex))
    .setOrigin(0.5, 0)
    .setAlign("center")
    .setLineSpacing(-2)
    .setLetterSpacing(0)
    .setWordWrapWidth(at.cell - 4);
}

export class BoardGauntletMount implements TableScenery {
  readonly #scene: Phaser.Scene;
  /** The table the Board is drawing: during the villain phase's walkthrough it is behind the store's. */
  #game: GameState | null = null;
  /** Stones that arrived and have not finished flaring. */
  readonly #flares: Arrivals<string, true, true>;
  readonly #place = new SpotKeeper<Size>();
  /** The pictures this mount made, freed with it. */
  readonly #textures = new Set<string>();
  #drawn: { readonly rect: Rect; readonly view: GauntletView } | null = null;
  /** The sizes worked out for the names last read. */
  #sized: { readonly key: string; readonly sizes: readonly Size[] } | null = null;

  constructor(scene: Phaser.Scene, replay: boolean) {
    this.#scene = scene;
    this.#flares = new Arrivals((before) => (before === undefined ? true : null), replay);
  }

  observe(state: SessionState, before: GameState | null): void {
    this.#flares.observe(state, before === null);
  }

  /** A burst starts once the table is in sight; nothing to do the rest of the time. */
  tick(_deltaMs: number, covered: () => boolean, redraw: () => void): void {
    if (this.#flares.start(this.#scene.time.now, covered)) redraw();
  }

  drawUnder(_viewport: Rect, game: GameState | null): void {
    this.#game = game;
  }

  /** The story line stands clear of the row. */
  get keepClear(): Rect | null {
    return this.#drawn?.rect ?? null;
  }

  destroy(): void {
    for (const key of this.#textures) if (this.#scene.textures.exists(key)) this.#scene.textures.remove(key);
    this.#textures.clear();
  }

  /** Headless click-through hook only. */
  debug(): {
    readonly rect: Rect | null;
    readonly lit: readonly string[];
    readonly all: boolean;
    readonly flaring: readonly string[];
  } {
    return {
      rect: this.#drawn?.rect ?? null,
      lit: litStones(this.#drawn?.view ?? null),
      all: this.#drawn?.view.all ?? false,
      flaring: this.#flares.keys,
    };
  }

  drawOver(view: SceneryOverView): void {
    const game = this.#game;
    const row = game ? gauntletView(game) : null;
    this.#drawn = null;
    const version = liveVersionOf(game);
    const lit = new Map(litStones(row).map((id) => [id, true as const]));
    this.#flares.drawn(lit, version, appSession().settings.reducedMotion);
    if (!game || !row) return;
    const names = namesOf(game);
    const top = { x: view.viewport.x + view.viewport.width / 2, y: view.viewport.y };
    const moved = view.ground?.();
    const spot = this.#place.find(standingGround(this.#scene, view), this.#sizes(names), top, {
      scrollY: moved?.scrollY ?? 0,
      sliding: moved?.sliding ?? false,
    });
    // No bare ground: the Stones' own cards are the only sign.
    if (!spot) return this.#flares.keep(() => false);
    this.#drawn = { rect: spot.rect, view: row };
    this.#draw(names, row, spot.rect, spot.size);
  }

  /** The sizes on offer: a named one only where every name stands whole under its socket. */
  #sizes(names: ReadonlyMap<string, string>): readonly Size[] {
    const language = artLanguageNow();
    const key = [...names.values()].join("|");
    if (this.#sized?.key !== key) {
      const fits = (at: Size): boolean =>
        at.nameRoom === 0 ||
        [...names.values()].every((name) => {
          const text = nameText(this.#scene, name, at);
          const whole = text.width <= at.cell - 4 && text.height <= at.nameRoom;
          text.destroy();
          return whole;
        });
      this.#sized = { key, sizes: sizesFor(language).filter(fits) };
    }
    return this.#sized.sizes;
  }

  #draw(names: ReadonlyMap<string, string>, row: GauntletView, rect: Rect, at: Size): void {
    const scene = this.#scene;
    scene.add
      .image(rect.x, rect.y, this.#made(rowTexture(scene, row, at)))
      .setOrigin(0, 0)
      .setDisplaySize(at.width, at.height);
    row.sockets.forEach((socket, index) => {
      const centre = socketCentre(at, index);
      if (at.nameRoom > 0)
        nameText(scene, names.get(socket.cardId)!, at)
          .setPosition(rect.x + centre.x, rect.y + centre.y + at.radius + 2)
          .setAlpha(socket.lit ? 1 : 0.55);
      this.#flare(socket.cardId, socket.color, rect.x + centre.x, rect.y + centre.y, at);
    });
  }

  #made(key: string): string {
    this.#textures.add(key);
    return key;
  }

  /** The one burst of light as a Stone arrives, kept inside the row's own ground. */
  #flare(id: string, color: number, x: number, y: number, at: Size): void {
    const startedAt = this.#flares.get(id)?.startedAt ?? null;
    if (startedAt === null) return;
    const scene = this.#scene;
    const elapsed = scene.time.now - startedAt;
    if (elapsed >= FLARE_MS) return this.#flares.done(id);
    const burst = scene.add.image(x, y, this.#made(flareTexture(scene, color)));
    const widest = 2 * (at.radius + PAD + 3);
    const step = (time: number): void => {
      if (!burst.active) return;
      const part = Math.min(1, time / FLARE_MS);
      const size = widest * (0.4 + 0.6 * Math.min(1, part * 2.5));
      burst
        .setDisplaySize(size, size)
        .setRotation(0.5 * part)
        .setAlpha(1 - part ** 3);
      if (part >= 1) this.#flares.done(id);
    };
    step(elapsed);
    scene.tweens.addCounter({
      from: elapsed,
      to: FLARE_MS,
      duration: Math.max(1, FLARE_MS - elapsed),
      onUpdate: (tween) => step(tween.getValue() ?? FLARE_MS),
      onComplete: () => step(FLARE_MS),
    });
  }
}
