import { expect, it, vi } from "vitest";
import type { BoardFrame } from "../context.js";
import { ownNotes, unpressable } from "./stacks.js";

vi.mock("phaser", () => ({ default: {}, BlendModes: {} }));
vi.mock("../../../ui/tap.js", () => ({ onTap: () => {} }));
vi.mock("../../../ui/hold-target.js", () => ({ bindDragSurface: () => {} }));
vi.mock("../character-panel.js", () => ({ makeAttachedTap: () => {} }));
vi.mock("./tiles/tile-parts.js", () => ({ drawTileArt: () => {} }));

it("keeps what an old look notes off the table, and leaves the table what it has to destroy", () => {
  const table = { drawnBySchemes: new Set(), hitRects: new Map(), wheelRows: [], masks: [], buttons: [] };
  const own = ownNotes(table as unknown as BoardFrame) as unknown as typeof table;
  own.drawnBySchemes.add("ally");
  own.hitRects.set("ally", {});
  own.wheelRows.push({} as never);
  own.masks.push({} as never);
  own.buttons.push({} as never);
  expect(table.drawnBySchemes.size).toBe(0);
  expect(table.hitRects.size).toBe(0);
  expect(table.wheelRows).toEqual([]);
  expect(table.masks).toHaveLength(1);
  expect(table.buttons).toHaveLength(1);
});

it("silences a press registered anywhere in an old look", () => {
  const pressed = () => ({ input: { enabled: true }, disableInteractive: vi.fn() });
  const [near, deep] = [pressed(), pressed()];
  unpressable({ list: [near, { input: null }, { input: null, list: [deep] }] } as never);
  expect(near.disableInteractive).toHaveBeenCalled();
  expect(deep.disableInteractive).toHaveBeenCalled();
});
