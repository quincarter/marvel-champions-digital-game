/**
 * A second table layout for the tests and for `?tableLayouts=test`, so everything that needs more than one layout can be
 * tried while only one ships: the default table with left and right swapped, on two bands of its own, coming in from the
 * sides. No shipped build holds it (`dev/e2e-modules.ts`, `DEV_MODULE_NAMESPACE`).
 */
import type Phaser from "phaser";
import { accent, signal } from "../tokens.js";
import type { BoardLayout, Rect } from "../view/layout.js";
import type { TableLayout, TableLayoutEntry, Zones } from "./table-layout.js";

const FIXED: ReadonlySet<string> = new Set(["chrome", "tabs", "hand", "actionBar"]);

const mirrored = (base: TableLayout): TableLayout => ({
  tabbed: base.tabbed,
  place(input) {
    const placed = base.place(input);
    const { area } = input;
    const flip = (zone: Rect): Rect => ({ ...zone, x: 2 * area.x + area.width - zone.x - zone.width });
    const zones = Object.fromEntries(
      Object.entries(placed.zones).map(([name, zone]) => [name, zone && !FIXED.has(name) ? flip(zone) : zone]),
    ) as Zones;
    return { ...placed, zones, tableWindow: flip(placed.tableWindow) };
  },
  drawGround(scene: Phaser.Scene, { tableWindow }: BoardLayout) {
    const { x, y, width, height } = tableWindow;
    const g = scene.add.graphics();
    g.fillStyle(signal.cost.hex, 0.45).fillRect(x, y, width, height / 2);
    g.fillStyle(accent.redDeep.hex, 0.45).fillRect(x, y + height / 2, width, height / 2);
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

export const devTableLayout = (base: TableLayout): TableLayoutEntry => ({
  id: "dev-mirror",
  name: { en: "Mirror", es: "Espejo" },
  about: { en: "Left and right swapped", es: "Izquierda y derecha cambiadas" },
  picture: [
    { d: "M0 0H120V36H0Z", fill: "caution" },
    { d: "M0 40H120V76H0Z", fill: "red" },
    { d: "M79 7H115V31H79ZM19 7H75V31H19ZM87 45H115V69H87Z", fill: "paper" },
  ],
  load: async () => mirrored(base),
});
