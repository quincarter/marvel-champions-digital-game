/**
 * The ground a lasting scenery (#1682) may stand on: what the Board says is taken, and every piece of writing and
 * picture it has drawn so far (headings and captions are in no rect list).
 */
import type Phaser from "phaser";
import type { Ground } from "../../../view/scenery/bare-spot.js";
import type { Rect } from "../../../view/layout.js";
import { LASTING, PASSING_DEPTH } from "../passing.js";
import type { SceneryOverView } from "./table-scenery.js";

const DRAWN: ReadonlySet<string> = new Set(["Text", "Image", "Sprite", "NineSlice"]);

/**
 * The writing and pictures standing on the table. A card in flight, a damage number or a phase band passes over it and
 * takes no ground (`PASSING_DEPTH`).
 */
export function drawnRects(scene: Phaser.Scene, viewport: Rect): Rect[] {
  const found: Rect[] = [];
  const walk = (objects: readonly Phaser.GameObjects.GameObject[]): void => {
    for (const object of objects) {
      const each = object as Phaser.GameObjects.Image & { list?: Phaser.GameObjects.GameObject[] };
      if (!each.visible || each.alpha === 0) continue;
      if (each.depth >= PASSING_DEPTH && !each.getData?.(LASTING)) continue;
      if (each.list) walk(each.list);
      else if (DRAWN.has(each.type)) {
        const { x, y, width, height } = each.getBounds();
        // The felt itself and a full-screen wash are ground, not a thing standing on it.
        if (width * height < viewport.width * viewport.height * 0.4) found.push({ x, y, width, height });
      }
    }
  };
  walk(scene.children.list);
  return found;
}

const covers = (rect: Rect, over: Rect): boolean =>
  rect.x <= over.x &&
  rect.y <= over.y &&
  rect.x + rect.width >= over.x + over.width &&
  rect.y + rect.height >= over.y + over.height;

/** Null while something lies over the whole table. */
export function standingGround(scene: Phaser.Scene, view: SceneryOverView): Ground | null {
  const extra = view.ground?.();
  if (extra?.reserved.some((rect) => covers(rect, view.viewport))) return null;
  return {
    viewport: view.viewport,
    taken: [...view.taken(), ...drawnRects(scene, view.viewport), ...(extra?.reserved ?? [])],
    panels: extra?.panels ?? [],
  };
}
