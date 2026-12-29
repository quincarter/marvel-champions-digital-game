import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { accent, signal } from "../../tokens.js";
import type { LayoutOptions } from "../../view/layout.js";
import { boardLayout } from "../board-layout.js";
import { chooseTableLayout, DEFAULT_TABLE_LAYOUT_ID } from "../index.js";
import { drawFaceOffField } from "./face-off-field.js";

// The entrance's sound brings in the whole app, seconds of code the first hook would wait for.
vi.mock("../../audio/landing-sound.js", () => ({ landingSound: () => ({ at() {}, end() {} }) }));

// The first pick of a layout may read much of the app with it: over the 10 s default beside many other files.
beforeEach(async () => {
  await chooseTableLayout("face-off");
}, 120_000);
afterEach(() => chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID));

/** What the ground is painted with, left to right, and the plain color a renderer without gradients would use. */
function washes(width: number, height: number, options: LayoutOptions) {
  const found: { x: number; end: number; left: number; right: number; plain: number }[] = [];
  let plain = 0;
  let blend: [number, number] | null = null;
  const pen: object = new Proxy(
    {},
    {
      get:
        (_, name) =>
        (...args: number[]) => {
          if (name === "fillStyle") [plain, blend] = [args[0]!, null];
          if (name === "fillGradientStyle") blend = [args[0]!, args[1]!];
          if (name === "fillRect" && blend)
            found.push({ x: args[0]!, end: args[0]! + args[2]!, left: blend[0], right: blend[1], plain });
          return pen;
        },
    },
  );
  const viewport = { x: 0, y: 0, width, height };
  const layout = boardLayout(viewport, options);
  drawFaceOffField(
    {
      add: { graphics: () => pen, tileSprite: () => pen },
      textures: { exists: () => true },
    } as unknown as Phaser.Scene,
    layout,
    viewport,
  );
  return { layout, found };
}

describe("the ground under the two sides", () => {
  it.each([
    ["alone", 1440, 900, {}],
    ["beside a docked phase", 1440, 900, { villainDock: 440 }],
    ["squeezed to the upright shape", 1024, 768, { villainDock: 520 }],
    ["on an upright tablet", 820, 1180, {}],
    ["under the hand while the log is open", 820, 1180, { activeTab: "log" }],
  ] as const)("is blue from your edge and red to the villain's, meeting halfway: %s", (_name, width, height, more) => {
    const { layout, found } = washes(width, height, { playerCount: 1, ...more });
    const table = layout.tableWindow;
    expect(found).toHaveLength(2);
    const [mine, theirs] = found as [(typeof found)[0], (typeof found)[0]];
    expect(mine).toMatchObject({ x: table.x, left: signal.cost.hex, plain: signal.cost.hex });
    expect(theirs).toMatchObject({
      end: table.x + table.width,
      right: accent.redDeep.hex,
      plain: accent.redDeep.hex,
    });
    expect(mine.end).toBe(theirs.x);
    expect(mine.end - table.x).toBeCloseTo(theirs.end - mine.end, 0);
  });
});
