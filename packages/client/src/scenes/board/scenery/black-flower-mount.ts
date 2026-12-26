/**
 * The board's mount for Shadowland's black flower (#1682): a dark flower on bare ground near each Creeping Corruption,
 * a petal open per corruption counter and in full bloom once the card has turned over, always with the count written
 * under it. `view/scenery/black-flower.ts` decides. Each flower is one picture per state, drawn once; nothing here runs
 * between redraws but the petals that have just moved.
 */
import type Phaser from "phaser";
import type { GameState, PlayerId } from "@mc/engine";
import { drawnDensity } from "../../../platform/screen-settings.js";
import { appSession } from "../../../session.js";
import type { SessionState } from "../../../store/session-store.js";
import { accent, surface, typeRole } from "../../../tokens.js";
import { textStyle } from "../../../ui/theme.js";
import type { Rect } from "../../../view/layout.js";
import { playerName } from "../../../view/names.js";
import { Arrivals } from "../../../view/scenery/arrivals.js";
import { SpotKeeper } from "../../../view/scenery/bare-spot.js";
import {
  blackFlowerView,
  bloomChange,
  PETALS,
  type Bloom,
  type BloomChange,
} from "../../../view/scenery/black-flower.js";
import { focusKey } from "../selection.js";
import { liveVersionOf } from "./live-version.js";
import { standingGround } from "./standing-ground.js";
import type { SceneryOverView, TableScenery } from "./table-scenery.js";

const MOVE_MS = 900;
const GAP = 4;
const LABEL = 16;
const NAME = 13;

interface Size {
  readonly width: number;
  readonly height: number;
  /** The flower's own square, and the width each hero's place takes. */
  readonly flower: number;
  readonly seat: number;
  readonly named: boolean;
  /** True where only the viewing player's flower is drawn. */
  readonly one: boolean;
}

/**
 * Best first: every hero's flower, then only the viewing player's, down to a small mark. With several heroes a flower
 * always stands with its hero's name, as wide as the longest name (`nameWidth`), so no name is ever cut.
 */
function sizesFor(count: number, nameWidth: number): Size[] {
  const row = (flower: number, seats: number, one: boolean): Size => {
    const named = count > 1;
    const seat = named ? Math.max(flower, nameWidth + 8) : flower;
    return {
      flower,
      seat,
      named,
      one,
      width: seats * seat + (seats - 1) * GAP,
      height: flower + LABEL + (named ? NAME : 0),
    };
  };
  const all = [104, 80, 62, 48].map((flower) => row(flower, count, false));
  return [...all, ...[48, 36, 26].map((flower) => row(flower, 1, true))];
}

/** One petal from the origin outwards along -y. */
function petalPath(context: CanvasRenderingContext2D, length: number, width: number): void {
  context.beginPath();
  context.moveTo(0, 0);
  context.bezierCurveTo(-width, -length * 0.25, -width * 0.8, -length * 0.8, 0, -length);
  context.bezierCurveTo(width * 0.8, -length * 0.8, width, -length * 0.25, 0, 0);
  context.closePath();
}

function openPetal(context: CanvasRenderingContext2D, length: number, outer: boolean): void {
  const fill = context.createLinearGradient(0, 0, 0, -length);
  fill.addColorStop(0, "#14030f");
  fill.addColorStop(1, outer ? accent.redDeep.css : "#8a1c66");
  petalPath(context, length, length * (outer ? 0.36 : 0.44));
  context.fillStyle = fill;
  context.fill();
  context.lineWidth = Math.max(1, length * 0.06);
  context.strokeStyle = outer ? accent.heroRed.css : "#ff5cab";
  context.stroke();
  context.beginPath();
  context.moveTo(0, -length * 0.15);
  context.quadraticCurveTo(length * 0.07, -length * 0.5, 0, -length * 0.78);
  context.lineWidth = Math.max(0.75, length * 0.035);
  context.stroke();
}

const angleOf = (petal: number): number => (petal * Math.PI * 2) / PETALS;
const lengthOf = (flower: number, bloomed: boolean): number => flower * (bloomed ? 0.39 : 0.44);

/** The flower for one state, made once and reused. */
function flowerTexture(scene: Phaser.Scene, flower: number, open: number, bloomed: boolean, seeds: number): string {
  const density = drawnDensity();
  const key = `black-flower-${flower}-${open}-${bloomed ? 1 : 0}-${seeds}-${density}`;
  if (scene.textures.exists(key)) return key;
  const side = Math.ceil(flower * density);
  const texture = scene.textures.createCanvas(key, side, side)!;
  const context = texture.context;
  context.scale(density, density);
  const half = flower / 2;
  context.translate(half, half);
  context.beginPath();
  context.arc(0, 0, half - 0.5, 0, Math.PI * 2);
  context.fillStyle = surface.ink.css;
  context.fill();

  const length = lengthOf(flower, bloomed);
  if (bloomed) {
    for (let petal = 0; petal < PETALS; petal++) {
      context.save();
      context.rotate(angleOf(petal) + Math.PI / PETALS);
      openPetal(context, flower * 0.48, true);
      context.restore();
    }
  }
  for (let petal = 0; petal < PETALS; petal++) {
    context.save();
    context.rotate(angleOf(petal));
    if (petal < open) openPetal(context, length, false);
    else {
      // A closed bud: small and dashed, so the count reads without colour.
      petalPath(context, length * 0.66, length * 0.2);
      context.setLineDash([Math.max(2, flower * 0.04), Math.max(1.5, flower * 0.028)]);
      context.lineWidth = Math.max(1, flower * 0.016);
      context.strokeStyle = "rgba(244, 239, 227, 0.45)";
      context.stroke();
      context.setLineDash([]);
    }
    context.restore();
  }
  context.beginPath();
  context.arc(0, 0, flower * 0.13, 0, Math.PI * 2);
  context.fillStyle = "#14030f";
  context.fill();
  context.lineWidth = Math.max(1, flower * 0.022);
  context.strokeStyle = bloomed ? accent.heroRed.css : "#ff5cab";
  context.stroke();
  // In bloom, the counters that now lead to defeat gather as seeds in its heart.
  for (let seed = 0; seed < seeds; seed++) {
    const angle = angleOf(seed) - Math.PI / 2;
    context.beginPath();
    context.arc(Math.cos(angle) * flower * 0.07, Math.sin(angle) * flower * 0.07, flower * 0.028, 0, Math.PI * 2);
    context.fillStyle = surface.paper.css;
    context.fill();
  }
  texture.refresh();
  return key;
}

/** A single open petal, its base at the middle of the picture, for the one that is moving. */
function petalTexture(scene: Phaser.Scene, flower: number, bloomed: boolean): string {
  const density = drawnDensity();
  const key = `black-flower-petal-${flower}-${bloomed ? 1 : 0}-${density}`;
  if (scene.textures.exists(key)) return key;
  const side = Math.ceil(flower * density);
  const texture = scene.textures.createCanvas(key, side, side)!;
  texture.context.scale(density, density);
  texture.context.translate(flower / 2, flower / 2);
  openPetal(texture.context, lengthOf(flower, bloomed), false);
  texture.refresh();
  return key;
}

export class BoardBlackFlowerMount implements TableScenery {
  readonly #scene: Phaser.Scene;
  #game: GameState | null = null;
  /** The petals and blooms that have just moved, by player. */
  readonly #moves: Arrivals<PlayerId, Bloom, BloomChange>;
  readonly #place = new SpotKeeper<Size>();
  /** The pictures this mount made, freed with it. */
  readonly #textures = new Set<string>();
  readonly #widths = new Map<string, number>();
  #drawn: { readonly rect: Rect; readonly blooms: readonly Bloom[]; readonly flower: number } | null = null;

  constructor(scene: Phaser.Scene, replay: boolean) {
    this.#scene = scene;
    this.#moves = new Arrivals(bloomChange, replay);
  }

  observe(state: SessionState, before: GameState | null): void {
    this.#moves.observe(state, before === null);
  }

  /** Petals start moving once the table is in sight; nothing to do the rest of the time. */
  tick(_deltaMs: number, covered: () => boolean, redraw: () => void): void {
    if (this.#moves.start(this.#scene.time.now, covered)) redraw();
  }

  drawUnder(_viewport: Rect, game: GameState | null): void {
    this.#game = game;
  }

  /** The story line stands clear of the flower. */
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
    readonly flower: number | null;
    readonly blooms: readonly Bloom[];
    readonly moving: readonly PlayerId[];
  } {
    return {
      rect: this.#drawn?.rect ?? null,
      flower: this.#drawn?.flower ?? null,
      blooms: this.#drawn?.blooms ?? [],
      moving: this.#moves.keys,
    };
  }

  drawOver(view: SceneryOverView): void {
    const game = this.#game;
    const blooms = game ? blackFlowerView(game) : [];
    this.#drawn = null;
    const version = liveVersionOf(game);
    const byPlayer = new Map(blooms.map((bloom) => [bloom.playerId, bloom]));
    this.#moves.drawn(byPlayer, version, appSession().settings.reducedMotion);
    if (!game || blooms.length === 0) return;
    const mine = blooms.find((bloom) => bloom.playerId === view.seat) ?? blooms[0]!;
    const card =
      view.focusRects.get(focusKey({ kind: "card", instanceId: mine.instanceId })) ??
      view.focusRects.get(
        focusKey({
          kind: "card",
          instanceId: game.players.find((p) => p.playerId === mine.playerId)!.identity.instanceId,
        }),
      );
    const anchor = card
      ? { x: card.x + card.width / 2, y: card.y + card.height / 2 }
      : { x: view.viewport.x + view.viewport.width / 2, y: view.viewport.y };
    const nameWidth =
      blooms.length > 1 ? Math.max(...blooms.map((b) => this.#widthOf(playerName(game, b.playerId)))) : 0;
    const moved = view.ground?.();
    const spot = this.#place.find(standingGround(this.#scene, view), sizesFor(blooms.length, nameWidth), anchor, {
      scrollY: moved?.scrollY ?? 0,
      sliding: moved?.sliding ?? false,
    });
    // No bare ground: the card's own counter says it.
    if (!spot) return this.#moves.keep(() => false);
    const { flower, seat, named, one } = spot.size;
    const shown = one ? [mine] : blooms;
    this.#drawn = { rect: spot.rect, blooms: shown, flower };
    this.#moves.keep((id) => shown.some((bloom) => bloom.playerId === id));
    shown.forEach((bloom, index) => {
      const x = spot.rect.x + index * (seat + GAP);
      this.#draw(game, bloom, { x, y: spot.rect.y, width: seat, height: spot.rect.height }, flower, named);
    });
  }

  /** How wide a hero's name stands, measured once a name. */
  #widthOf(name: string): number {
    let width = this.#widths.get(name);
    if (width === undefined) {
      const text = this.#scene.add.text(0, 0, name, textStyle(typeRole.label, surface.paper.hex));
      width = Math.ceil(text.width);
      text.destroy();
      this.#widths.set(name, width);
    }
    return width;
  }

  #made(key: string): string {
    this.#textures.add(key);
    return key;
  }

  #draw(game: GameState, bloom: Bloom, rect: Rect, flower: number, named: boolean): void {
    const scene = this.#scene;
    const centre = { x: rect.x + rect.width / 2, y: rect.y + flower / 2 };
    const seeds = bloom.bloomed ? Math.min(PETALS, bloom.counters) : 0;

    let move = this.#moves.get(bloom.playerId);
    // A move still waiting for the table to be in sight stands at its start.
    let elapsed = move ? scene.time.now - (move.startedAt ?? scene.time.now) : null;
    if (elapsed !== null && elapsed >= MOVE_MS) {
      this.#moves.done(bloom.playerId);
      move = null;
      elapsed = null;
    }
    const running = elapsed === null ? null : move!.change;
    // While petals move, the picture holds those that stay and each mover is a picture of its own.
    const moved = running && !running.bloomed ? running.petals : 0;
    const staying = moved > 0 ? bloom.open - moved : bloom.open;
    const picture = scene.add
      .image(centre.x, centre.y, this.#made(flowerTexture(scene, flower, staying, bloom.bloomed, seeds)))
      .setDisplaySize(flower, flower);
    const petals: Phaser.GameObjects.Image[] = [];
    for (let index = 0; index < Math.abs(moved); index++) {
      const petal = moved > 0 ? staying + index : bloom.open + index;
      petals.push(
        scene.add
          .image(centre.x, centre.y, this.#made(petalTexture(scene, flower, bloom.bloomed)))
          .setDisplaySize(flower, flower)
          .setRotation(angleOf(petal)),
      );
    }
    this.#label(game, bloom, rect, flower, named);
    if (elapsed === null) return;
    const full = picture.scale;
    const step = (time: number): void => {
      if (!picture.active) return;
      const part = Math.min(1, time / MOVE_MS);
      const eased = 1 - (1 - part) ** 3;
      if (running!.bloomed) picture.setScale(full * (0.45 + 0.55 * eased)).setRotation(-2.2 * (1 - eased));
      for (const petal of petals) {
        const size = moved > 0 ? 0.15 + 0.85 * eased : 1 - 0.85 * eased;
        petal.setScale(full * size).setAlpha(moved > 0 ? 1 : 1 - eased);
      }
      if (part >= 1) this.#moves.done(bloom.playerId);
    };
    step(elapsed);
    if (move!.startedAt === null) return;
    scene.tweens.addCounter({
      from: elapsed,
      to: MOVE_MS,
      duration: Math.max(1, MOVE_MS - elapsed),
      onUpdate: (tween) => step(tween.getValue() ?? MOVE_MS),
      onComplete: () => step(MOVE_MS),
    });
  }

  /** The count on the card's present face, and the hero's name where the game has several. */
  #label(game: GameState, bloom: Bloom, rect: Rect, flower: number, named: boolean): void {
    const scene = this.#scene;
    const middle = rect.x + rect.width / 2;
    const top = rect.y + flower;
    const plate = scene.add.graphics();
    const count = scene.add
      .text(middle, top + LABEL / 2, `${bloom.counters}/${PETALS}`, textStyle(typeRole.label, surface.paper.hex))
      .setOrigin(0.5);
    const width = Math.min(rect.width, count.width + 14);
    plate.fillStyle(bloom.bloomed ? accent.heroRed.hex : surface.ink.hex, 1);
    plate.fillRoundedRect(middle - width / 2, top + 1, width, LABEL - 2, 5);
    scene.children.bringToTop(count);
    if (!named) return;
    const name = scene.add
      .text(
        middle,
        top + LABEL + NAME / 2,
        playerName(game, bloom.playerId),
        textStyle(typeRole.label, surface.paper.hex),
      )
      .setOrigin(0.5);
    plate.fillStyle(surface.ink.hex, 1);
    plate.fillRoundedRect(middle - rect.width / 2, top + LABEL, rect.width, NAME, 4);
    scene.children.bringToTop(name);
  }
}
