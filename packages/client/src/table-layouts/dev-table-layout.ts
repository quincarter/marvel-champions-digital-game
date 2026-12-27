/**
 * A second table layout for the tests and for `?tableLayouts=test`, so everything that needs more than one layout can be
 * tried while only one ships: the default table with left and right swapped, on two bands of its own, coming in from the
 * sides. No shipped build holds it (`dev/e2e-modules.ts`, `DEV_MODULE_NAMESPACE`).
 */
import type Phaser from "phaser";
import { accent, signal } from "../tokens.js";
import type { BoardLayout, Rect } from "../view/layout.js";
import type { PlacedZones, TableLayout, TableLayoutEntry } from "./table-layout.js";

const FIXED: ReadonlySet<string> = new Set(["chrome", "tabs", "hand", "actionBar"]);

const mirrored = (base: TableLayout): TableLayout => ({
  place(input) {
    const placed = base.place(input);
    const { area } = input;
    const flip = (zone: Rect): Rect => ({ ...zone, x: 2 * area.x + area.width - zone.x - zone.width });
    const zones = Object.fromEntries(
      Object.entries(placed.zones).map(([name, zone]) => [name, zone && !FIXED.has(name) ? flip(zone) : zone]),
    ) as unknown as PlacedZones["zones"];
    return { ...placed, zones, tableWindow: flip(placed.tableWindow) };
  },
  drawGround(scene: Phaser.Scene, { tableWindow }: BoardLayout, area: Rect) {
    const bottom = area.y + area.height;
    const middle = Math.min(Math.max(tableWindow.y + tableWindow.height / 2, area.y), bottom);
    const g = scene.add.graphics();
    g.fillStyle(signal.cost.hex, 0.45).fillRect(area.x, area.y, area.width, middle - area.y);
    g.fillStyle(accent.redDeep.hex, 0.45).fillRect(area.x, middle, area.width, bottom - middle);
  },
  enter(scene) {
    const camera = scene.cameras.main;
    camera.setScroll(camera.width, 0);
    const slide = scene.tweens.add({ targets: camera, scrollX: 0, duration: 460, ease: "Cubic.easeOut" });
    return () => {
      slide.remove();
      camera.setScroll(0, 0);
    };
  },
});

export const devTableLayout = (base: TableLayout, layout: TableLayout = mirrored(base)): TableLayoutEntry => ({
  id: "dev-mirror",
  name: { en: "Mirror", es: "Espejo" },
  about: { en: "Left and right swapped", es: "Izquierda y derecha cambiadas" },
  picture: [
    { d: "M0 0H120V36H0Z", fill: "caution" },
    { d: "M0 40H120V76H0Z", fill: "red" },
    { d: "M79 7H115V31H79ZM19 7H75V31H19ZM87 45H115V69H87Z", fill: "paper" },
  ],
  load: async () => layout,
});
