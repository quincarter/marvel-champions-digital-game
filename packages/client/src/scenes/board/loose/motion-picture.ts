/**
 * The table as two pictures while cards move over it (#659).
 *
 * A table of loose cards is some two hundred draw calls; repainting it on every frame of a motion cost 23 to 45 ms a
 * frame on a slow phone. So the table as it was and the table as it will be are each drawn once and copied off the
 * canvas, which makes a picture the same to the pixel (antialiasing and all). The real table, already built as it will
 * be, stays where it is and only stops painting: it keeps its place in the camera's render list, which is what Phaser
 * reads to tell which of two controls under a finger is on top (`InputPlugin#sortGameObjects`), so ending the motion is
 * showing it again, with nothing to build. What lives on it (a tween's object: a number popping, a count running, a
 * card turning) is not pictured: it is held still until the hit and drawn live from then on. Whatever is added later
 * (banners, the guide, floating words) is not in any list here, so it draws as usual over the pictures.
 */
import type Phaser from "phaser";
import { tweenOwnerOf } from "../../../ui/bound-tween.js";
import type { Rect } from "../../../view/layout.js";
import { landsElsewhere, type PressMap } from "../../../view/motion-picture-rules.js";

type Item = Phaser.GameObjects.GameObject;
type Camera = Phaser.Cameras.Scene2D.Camera;
type Drawn = Item & {
  visible: boolean;
  depth: number;
  parentContainer?: Drawn | null;
  list?: Drawn[];
  workerJob?: number;
  willRender(camera: Camera): boolean;
  setVisible(on: boolean): unknown;
};

/** Below every table object: the pictures lie under whatever is still drawn live. */
const UNDER = -1_000_000;
/** Above every table object: what takes a press that would land on something else than what was seen. */
const SHIELD = 1_000_000;
/** A pile's own count and label reach a little past its box. */
const PILE_MARGIN = 6;

/** A pile that keeps showing what it did until its card lands on it. */
export interface PileUntil {
  readonly rect: Rect;
  readonly at: number;
}

type Cameras = Phaser.Cameras.Scene2D.CameraManager & {
  getVisibleChildren(children: Item[], camera: Camera): Item[];
  render(renderer: unknown, children: unknown): void;
};

/**
 * Lists `object` for the camera as its own render step would, painting nothing: itself, then (a container) each child
 * that would draw, in order. A layer is not listed itself, as in Phaser.
 */
function listOnly(object: Drawn, camera: Camera): void {
  if (object.type !== "Layer") camera.addToRenderList(object);
  if (object.type !== "Container" && object.type !== "Layer") return;
  for (const child of object.list ?? []) if (child.willRender(camera)) listOnly(child, camera);
}

/** A render step that only lists: the object's own, while it is covered. */
const unpainted = (_renderer: unknown, object: Drawn, context: { camera: Camera | null }): void => {
  if (context.camera) listOnly(object, context.camera);
};

/** The object's own render step, set aside: `renderWebGLStep` is the class's, so dropping the object's puts it back. */
type Stepped = { renderWebGLStep?: typeof unpainted };

/** The places of a table as they are now: the frame's own maps change when a card is lifted. */
const copyOf = (table: PressMap): PressMap => ({
  focusRects: new Map(table.focusRects),
  hitRects: new Map(table.hitRects),
  pileRects: new Map(table.pileRects),
});

/** A label the text worker has not painted yet (`ui/lazy-text.ts`), in `object` or anywhere inside it. */
const painting = (object: Drawn): boolean => object.workerJob !== undefined || !!object.list?.some(painting);

let serial = 0;

export class MotionPictures {
  readonly #scene: Phaser.Scene;
  readonly #keys: string[] = [];
  #images: Phaser.GameObjects.Image[] = [];
  #crops: { readonly image: Phaser.GameObjects.Image; readonly at: number }[] = [];
  #shield: Phaser.GameObjects.Zone | null = null;
  /** Table objects not painting: those the new picture stands for, and those held back until the hit. */
  readonly #unpainted = new Set<Drawn>();
  /** The new table's still objects, waiting to be pictured. */
  #still: Drawn[] = [];
  #held: Drawn[] = [];
  /** The drawn cards that move, and which objects showed when the new table was last pictured. */
  #moving: readonly Drawn[] = [];
  #shown = "";
  #tweens: Phaser.Tweens.Tween[] = [];
  #old: string | null = null;
  #next = false;
  #released = false;

  private constructor(scene: Phaser.Scene) {
    this.#scene = scene;
  }

  /** Null where there is no WebGL to copy from: the table is then drawn live, as before. */
  static of(scene: Phaser.Scene): MotionPictures | null {
    const renderer = scene.sys?.game?.renderer as { gl?: unknown } | undefined;
    return renderer?.gl ? new MotionPictures(scene) : null;
  }

  /** Takes the picture of the table on screen: `table` as it was last built. False when it cannot be taken. */
  captureOld(table: readonly Item[]): boolean {
    const tweens = this.#scene.tweens;
    this.#old = this.#capture((table as Drawn[]).filter((o) => o.active && o.visible && !tweens.isTweening(o)));
    return this.#old !== null;
  }

  /**
   * Puts the old picture over the table just built, which stops painting. `table` is every object of that build,
   * `seen` and `under` where things are on the two tables. The new table is pictured by `picture`.
   */
  cover(table: readonly Item[], seen: PressMap, under: PressMap, moving: readonly Item[] = []): void {
    const drawn = table as Drawn[];
    const inTable = new Set<Item>(drawn);
    const living = new Set<Item>();
    // A card that moves is part of the picture, under what lies on it: `refresh` takes it again as cards leave and land.
    this.#moving = moving as Drawn[];
    for (const tween of this.#scene.tweens.getTweens() as Phaser.Tweens.Tween[]) {
      const owner = tweenOwnerOf(tween);
      const targets = owner ? [owner] : ((tween.targets ?? []) as unknown[]);
      let found = false;
      for (const target of targets) {
        let item = target as Drawn;
        while (item?.parentContainer) item = item.parentContainer;
        if (!inTable.has(item)) continue;
        living.add(item);
        found = true;
      }
      if (!found) continue;
      tween.pause();
      this.#tweens.push(tween);
    }
    this.#still = drawn.filter((o) => o.visible && !living.has(o));
    this.#held = drawn.filter((o) => o.visible && living.has(o));
    for (const object of [...this.#still, ...this.#held]) this.#unpaint(object);

    const { width, height } = this.#scene.scale.gameSize;
    this.#images = [this.#picture(this.#old!, UNDER + 1, width, height)];
    const shield = this.#scene.add.zone(0, 0, width, height).setOrigin(0).setDepth(SHIELD);
    // The new table as built: a mouse over a hidden card lifts it and moves its places on the live table, which must
    // not turn a press on the card the player sees into one that "lands elsewhere".
    const built = copyOf(under);
    shield.setInteractive({}, (_area: unknown, x: number, y: number) => landsElsewhere(seen, built, x, y));
    this.#shield = shield;
  }

  /**
   * Takes the new table's picture, once every label of it is painted or, `now`, as it stands. False when it cannot be
   * taken at all: the table is then to be shown itself.
   */
  picture(now = false): boolean {
    if (this.#next || (!now && this.#still.some(painting))) return true;
    const next = this.#captureNew();
    if (next === null) return false;
    const { width, height } = this.#scene.scale.gameSize;
    this.#images.push(this.#picture(next, UNDER, width, height));
    this.#next = true;
    return true;
  }

  /** Takes the new table's picture again when a card has been lifted off it, or set back, since the last one. */
  refresh(): void {
    if (!this.#next || this.#showing() === this.#shown) return;
    const next = this.#captureNew();
    if (next === null) return;
    const image = this.#images[1]!;
    const old = image.texture.key;
    image.setTexture(next);
    this.#scene.textures.remove(old);
    this.#keys.splice(this.#keys.indexOf(old), 1);
  }

  #showing(): string {
    return [...this.#still, ...this.#moving].map((object) => (object.visible ? 1 : 0)).join("");
  }

  #captureNew(): string | null {
    for (const object of this.#still) this.#paint(object);
    const showing = this.#showing();
    const next = this.#capture(this.#still);
    // One that could not be taken is not tried again until what shows changes.
    this.#shown = showing;
    for (const object of this.#still) this.#unpaint(object);
    return next;
  }

  /** The hit: the new table's picture shows, each pile keeping the old one until its card lands. */
  release(piles: readonly PileUntil[]): boolean {
    if (this.#released) return true;
    if (!this.picture(true)) return false;
    this.#released = true;
    this.#shield?.destroy();
    this.#shield = null;
    this.#images[0]?.setVisible(false);
    const { width, height } = this.#scene.scale.gameSize;
    this.#crops = piles.map(({ rect, at }) => {
      const x = Math.max(0, rect.x - PILE_MARGIN);
      const y = Math.max(0, rect.y - PILE_MARGIN);
      const image = this.#picture(this.#old!, UNDER + 1, width, height);
      image.setCrop(x, y, rect.width + 2 * PILE_MARGIN, rect.height + 2 * PILE_MARGIN);
      return { image, at };
    });
    for (const object of this.#held) this.#paint(object);
    this.#held = [];
    for (const tween of this.#tweens) tween.resume();
    this.#tweens = [];
    return true;
  }

  /** Drops the pile pictures whose cards have landed. */
  land(at: number): void {
    for (const crop of this.#crops) if (crop.at <= at) crop.image.setVisible(false);
  }

  /** Shows the table itself and frees the pictures. */
  destroy(): void {
    for (const tween of this.#tweens) tween.resume();
    this.#tweens = [];
    // Cut short before the hit, floating words made for it are dropped by the draw that follows, and never show.
    for (const object of this.#held) if (object.depth >= 1000) object.setVisible?.(false);
    for (const object of [...this.#unpainted]) this.#paint(object);
    this.#held = [];
    this.#still = [];
    this.#shield?.destroy();
    this.#shield = null;
    for (const image of [...this.#images, ...this.#crops.map((crop) => crop.image)]) image.destroy();
    this.#images = [];
    this.#crops = [];
    for (const key of this.#keys.splice(0)) if (this.#scene.textures.exists(key)) this.#scene.textures.remove(key);
  }

  #unpaint(object: Drawn): void {
    (object as unknown as Stepped).renderWebGLStep = unpainted;
    this.#unpainted.add(object);
  }

  #paint(object: Drawn): void {
    delete (object as unknown as Stepped).renderWebGLStep;
    this.#unpainted.delete(object);
  }

  #picture(key: string, depth: number, width: number, height: number): Phaser.GameObjects.Image {
    return this.#scene.add.image(0, 0, key).setOrigin(0).setDisplaySize(width, height).setDepth(depth);
  }

  /**
   * Draws `items` alone to the canvas and copies what came out, at the screen's own pixels, into a new texture. Null
   * when anything on the way throws; the camera is put back as it was either way.
   */
  #capture(items: readonly Drawn[]): string | null {
    const scene = this.#scene;
    const cameras = scene.cameras as Cameras;
    const own = Object.getOwnPropertyDescriptor(cameras, "getVisibleChildren");
    // What a press before the next frame reads for which control is on top.
    const listed = cameras.cameras.map((camera) => [camera, [...camera.renderList]] as const);
    try {
      const renderer = scene.sys.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
      const gl = renderer.gl;
      const sorted = [...items].sort((a, b) => a.depth - b.depth);
      cameras.getVisibleChildren = (_children, camera) => sorted.filter((o) => o.willRender(camera));
      renderer.preRender();
      cameras.render(renderer, scene.children);
      renderer.postRender();

      const { width, height } = scene.scale.gameSize;
      const texture = renderer.createTexture2D(
        0,
        gl.LINEAR,
        gl.LINEAR,
        gl.CLAMP_TO_EDGE,
        gl.CLAMP_TO_EDGE,
        gl.RGBA,
        // No pixels: the storage is made again by the copy, at the canvas's size.
        null as unknown as HTMLCanvasElement,
        width,
        height,
        true,
        false,
        false,
      );
      renderer.glWrapper.updateBindingsFramebuffer({ bindings: { framebuffer: null } });
      renderer.glTextureUnits.bind(texture, 0, true, true);
      // A canvas with no alpha channel can only be copied into a texture with none.
      const format = gl.getContextAttributes()?.alpha ? gl.RGBA : gl.RGB;
      gl.copyTexImage2D(gl.TEXTURE_2D, 0, format, 0, 0, scene.sys.game.canvas.width, scene.sys.game.canvas.height, 0);
      const key = `motion-picture-${serial++}`;
      scene.textures.addGLTexture(key, texture);
      this.#keys.push(key);
      return key;
    } catch (error) {
      console.warn("The table could not be pictured; it is drawn live.", error);
      return null;
    } finally {
      if (own) Object.defineProperty(cameras, "getVisibleChildren", own);
      else delete (cameras as { getVisibleChildren?: unknown }).getVisibleChildren;
      for (const [camera, list] of listed) camera.renderList = [...list];
    }
  }
}
