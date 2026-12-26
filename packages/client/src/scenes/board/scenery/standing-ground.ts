/**
 * The ground a lasting scenery (#1682) may stand on: what the Board says is taken, and every piece of writing and
 * picture it has drawn so far (headings and captions are in no rect list).
 */
import type Phaser from "phaser";
import type { Ground } from "../../../view/scenery/bare-spot.js";
import type { Rect } from "../../../view/layout.js";
import { tableBox } from "../../../view/scenery/table-ground.js";
import type { BoardScene } from "../../board.js";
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

/**
 * True while something passing stands over `rect`: a story bubble, the removed-cards strip, a callout, a card in
 * flight. The felt-wide washes are the Board's `covered` to tell.
 */
export function passingOver(scene: Phaser.Scene, rect: Rect, viewport: Rect): boolean {
  const over = (objects: readonly Phaser.GameObjects.GameObject[]): boolean =>
    objects.some((object) => {
      const each = object as Phaser.GameObjects.Image & { list?: Phaser.GameObjects.GameObject[] };
      if (!each.visible || each.alpha === 0) return false;
      if (each.list) return over(each.list);
      // A Graphics has no bounds; what it backs is written or takes a press, and those have.
      if (!each.getBounds) return false;
      const { x, y, width, height } = each.getBounds();
      if (width * height >= viewport.width * viewport.height * 0.4) return false;
      return x < rect.x + rect.width && rect.x < x + width && y < rect.y + rect.height && rect.y < y + height;
    });
  return over(
    scene.children.list.filter((object) => {
      const each = object as Phaser.GameObjects.Image;
      return each.depth >= PASSING_DEPTH && !each.getData?.(LASTING);
    }),
  );
}

const covers = (rect: Rect, over: Rect): boolean =>
  rect.x <= over.x &&
  rect.y <= over.y &&
  rect.x + rect.width >= over.x + over.width &&
  rect.y + rect.height >= over.y + over.height;

/**
 * The table's own ground at this moment, and what of the docked villain phase lies over it. The dock keeps its place on
 * the Board until its closing slide is over, so both hold through the slide.
 */
export function tableOf(scene: Phaser.Scene, view: SceneryOverView): { viewport: Rect; docked: Rect[] } {
  const dock = (scene as Partial<Pick<BoardScene, "villainDockRects">>).villainDockRects?.();
  return {
    viewport: tableBox(view.viewport, view.ground().panels),
    docked: [dock?.panel, dock?.peekArea].flatMap((rect) => (rect ? [rect] : [])),
  };
}

/**
 * True while something lies over the whole table (a targeting or search sheet): the table is out of sight, so nothing
 * moves or gives up its turn on that account.
 */
export const underSheet = (view: SceneryOverView, table: Rect): boolean =>
  view.ground().reserved.some((rect) => covers(rect, table));

/** Null while something lies over the whole table. */
export function standingGround(scene: Phaser.Scene, view: SceneryOverView): Ground | null {
  const extra = view.ground();
  const table = tableOf(scene, view);
  if (underSheet(view, table.viewport)) return null;
  return {
    viewport: table.viewport,
    taken: [...view.taken(), ...drawnRects(scene, view.viewport), ...extra.reserved, ...table.docked],
    panels: extra.panels,
  };
}
