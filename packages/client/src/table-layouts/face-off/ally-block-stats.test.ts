/** Where this table says the hero's stats while an ally has the basic powers' block (#1827). */
import { describe, expect, it, vi } from "vitest";
import type { InstanceId } from "@mc/engine";
import type { BoardDrawContext } from "../../scenes/board/context.js";
import type { BoardModel } from "../../view/board-model.js";

vi.mock("phaser", () => ({ default: { WEBGL: 2, Math: { Vector2: class {} } } }));
vi.mock("../../scenes/board/tap-target.js", () => ({ addTapTarget() {} }));
vi.mock("../../scenes/board/basic-button.js", () => ({ drawBasicButton() {} }));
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

const { boardLayout } = await import("../board-layout.js");
const { chooseTableLayout } = await import("../index.js");
const { heroStatsElsewhere } = await import("../../scenes/board/basic-powers.js");

describe("the hero's stats while an ally has the powers' block", () => {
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
