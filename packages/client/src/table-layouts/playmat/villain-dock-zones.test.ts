import { describe, expect, it } from "vitest";
import { formFactorFor, rectsOverlap, type LayoutOptions, type Rect } from "../../view/layout.js";
import { villainBandOptions, villainDockWidthFor } from "../../view/villain-dock.js";
import { boardLayout } from "../board-layout.js";
import { currentTableLayout, DEFAULT_TABLE_LAYOUT_ID, useTableLayout } from "../index.js";
import { playmatLayout } from "./playmat-layout.js";

const onPhone = currentTableLayout();
const playmat = playmatLayout(onPhone);

const SCREENS: readonly (readonly [string, number, number, "beside" | "foot"])[] = [
  ["desktop", 1440, 900, "beside"],
  ["tablet sideways", 1180, 820, "beside"],
  ["tablet upright", 820, 1180, "foot"],
];

describe.each(SCREENS)("the table while the villain phase is docked: %s", (_name, width, height, side) => {
  const viewport: Rect = { x: 0, y: 0, width, height };

  it.each([1, 2, 3, 4])("keeps clear of the panel, no card under 120 tall, %i seats", (playerCount) => {
    expect(playmat.villainPhase!(formFactorFor(width, height))).toBe(side);
    // The band asks the layout in use what it wants of this screen.
    useTableLayout("playmat", playmat);
    const options: LayoutOptions = {
      playerCount,
      ...(side === "beside" ? { villainDock: villainDockWidthFor(width) } : villainBandOptions(viewport, 0)),
    };
    try {
      const at = boardLayout(viewport, options);
      if (side === "beside")
        expect(at.tableWindow.x + at.tableWindow.width).toBeLessThanOrEqual(width - options.villainDock!);
      else {
        expect(at.villainFoot).toBeDefined();
        for (const pinned of [at.tableWindow, at.zones.hand, at.zones.actionBar])
          expect(pinned.y + pinned.height).toBeLessThanOrEqual(at.villainFoot!.y);
      }
      const { villain, enemies, me, playArea, threat, encounter } = at.zones;
      const mats = [villain!, enemies!, me!, playArea!, threat!, encounter!];
      mats.forEach((rect, index) => {
        expect(rect.height).toBeGreaterThanOrEqual(120);
        for (const other of mats.slice(index + 1)) expect(rectsOverlap(rect, other)).toBe(false);
      });
    } finally {
      useTableLayout(DEFAULT_TABLE_LAYOUT_ID, onPhone);
    }
  });
});
