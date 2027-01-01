/**
 * The block of basic powers while an ally has it (#1827): the name over the numbers opens that ally's card, and the
 * hero's side is no longer told that the row says his stats.
 */
import { describe, expect, it, vi } from "vitest";
import type { InstanceId } from "@mc/engine";
import type { BoardModel } from "../../view/board-model.js";
import type { BoardDrawContext } from "./context.js";
import type { TapGesture } from "./tap-target.js";

const taps = vi.hoisted(() => [] as TapGesture[]);

vi.mock("phaser", () => ({ default: { WEBGL: 2, Math: { Vector2: class {} } } }));
vi.mock("./tap-target.js", () => ({
  addTapTarget: (_scene: unknown, _rect: unknown, gesture: TapGesture) => void taps.push(gesture),
}));
vi.mock("./basic-button.js", () => ({ drawBasicButton() {} }));
vi.mock("../../session.js", () => ({
  appSession: () => ({ store: { state: { offTurnSeat: null, peekSeat: null, game: null } } }),
}));
vi.mock("../../ui/theme.js", () => ({ cssOf: () => "#000", textStyle: () => ({}) }));
vi.mock("../../ui/widgets.js", () => ({
  fitText() {},
  fitTight() {},
  fitWrapped() {},
  hatchRect() {},
  starPoints() {},
}));

const { boardLayout } = await import("../../table-layouts/board-layout.js");
const { chooseTableLayout } = await import("../../table-layouts/index.js");
const { drawBasicPowers, heroStatsElsewhere } = await import("./basic-powers.js");

const drawn = (): unknown =>
  new Proxy(function () {}, {
    get: (_t, key) => (key === "then" ? undefined : key === Symbol.toPrimitive ? () => 10 : drawn()),
    apply: () => drawn(),
  });

describe("the ally's name over the basic powers", () => {
  it("opens the ally's card on a tap and on inspect", () => {
    const inspect = vi.fn();
    const ally = { instanceId: "ally-1" as InstanceId, name: "Mockingbird", exhausted: false, stats: [] };
    const ctx = {
      scene: { add: drawn(), children: { list: [] }, sys: { renderer: { type: 1 } } },
      marks: null,
      frame: { promptBox: null, powerArt: [], statRects: new Map(), sideStackTops: new Map(), powersAlly: null },
      controller: { basicActors: () => new Set([ally.instanceId]), basicRefusalFor: () => null },
      lowTable: false,
      inspect,
    };
    const model = { me: { exhausted: true, stats: [], disabledActions: [] }, myPlayArea: [ally], meOut: false };
    const rect = { x: 0, y: 0, width: 400, height: 110 };
    drawBasicPowers(ctx as unknown as BoardDrawContext, rect, model as unknown as BoardModel);
    expect(taps).toHaveLength(1);
    taps[0]!.onTap();
    taps[0]!.onInspect();
    expect(inspect.mock.calls).toEqual([[ally.instanceId], [ally.instanceId]]);
  });
});

describe("the hero's stats while an ally has the powers' block, on Face-off", () => {
  const ally = { instanceId: "ally-1" as InstanceId, name: "Mockingbird", exhausted: false, stats: [] };
  const said = (layout: Parameters<typeof heroStatsElsewhere>[2], exhausted: boolean): boolean =>
    heroStatsElsewhere(
      { marks: null, controller: { basicActors: () => new Set([ally.instanceId]) } } as unknown as BoardDrawContext,
      { me: { exhausted, stats: [] }, myPlayArea: [ally] } as unknown as BoardModel,
      layout,
      false,
    );
  const layoutAt = async (width: number, height: number, playerCount: number) => {
    await chooseTableLayout("face-off");
    return boardLayout({ x: 0, y: 0, width, height }, { playerCount });
  };

  it("are his side's on a low table", async () => {
    const low = await layoutAt(1180, 500, 1);
    expect(low.lowTable).toBe(true);
    expect([said(low, false), said(low, true)]).toEqual([true, false]);
  });

  it("stay where they were at full height, so nothing moves", async () => {
    for (const [width, height, players] of [
      [1920, 1080, 1],
      [1440, 900, 1],
      [1440, 980, 2],
    ] as const) {
      const layout = await layoutAt(width, height, players);
      expect([said(layout, false), said(layout, true)], `${width}x${height}`).toEqual([true, true]);
    }
  });
});
