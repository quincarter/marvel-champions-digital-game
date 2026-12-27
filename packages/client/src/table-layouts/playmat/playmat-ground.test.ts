import type Phaser from "phaser";
import { describe, expect, it, vi } from "vitest";
import type { BoardLayout, Rect } from "../../view/layout.js";
import { boardLayout } from "../board-layout.js";
import type { TableLayout } from "../table-layout.js";
import { playmatLayout } from "./playmat-layout.js";

/** As much of a scene as the ground draws on, with a display list in draw order. */
function fakeScene() {
  const list: { name: string; destroy?: () => void }[] = [];
  const graphics = () => {
    const gone: (() => void)[] = [];
    const made: Record<string, unknown> = { name: "bare" };
    for (const method of ["fillStyle", "fillRoundedRect", "lineStyle", "strokeRoundedRect"]) made[method] = () => made;
    made["once"] = (_event: string, then: () => void) => gone.push(then);
    made["destroy"] = () => {
      list.splice(list.indexOf(made as never), 1);
      for (const then of gone) then();
    };
    list.push(made as never);
    return made;
  };
  const children = {
    list,
    get length() {
      return list.length;
    },
    moveBelow(child: (typeof list)[number], under: (typeof list)[number]) {
      list.splice(list.indexOf(child), 1);
      list.splice(list.indexOf(under), 0, child);
    },
  };
  return {
    scene: { add: { graphics }, children } as unknown as Phaser.Scene,
    add: (name: string) => void list.push({ name }),
    names: () => list.map((object) => object.name),
    clear: () => [...list].forEach((object) => object.destroy?.()),
  };
}

const SCREEN: Rect = { x: 0, y: 0, width: 1440, height: 900 };
const layoutOf = (table: TableLayout): BoardLayout => ({
  ...boardLayout(SCREEN, { playerCount: 1 }),
  zones: table.place({ formFactor: "desktop", viewport: SCREEN, area: SCREEN, options: { playerCount: 1 } })
    .zones as BoardLayout["zones"],
});
const later = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A table whose mat code arrives when the test says. */
function table() {
  const made = fakeScene();
  const ground = { drawMats: vi.fn(() => made.add("mat")), freeMats: vi.fn() };
  let arrive!: () => void;
  const loads = vi.fn(() => new Promise<typeof ground>((resolve) => (arrive = () => resolve(ground))));
  const layout = playmatLayout({} as TableLayout, loads);
  const draw = () => layout.drawGround!(made.scene, layoutOf(layout), SCREEN);
  return { ...made, layout, ground, loads, draw, arrive: () => arrive() };
}

describe("a ground drawn before the mats' code is here", () => {
  it("stands bare, then puts the mats under the cards in the bare ones' place", async () => {
    const t = table();
    t.draw();
    t.add("card");
    expect(t.names()).toEqual(["bare", "bare", "card"]);
    t.arrive();
    await later();
    expect(t.names()).toEqual(["mat", "card"]);
    t.draw();
    expect(t.ground.drawMats).toHaveBeenCalledTimes(2);
  });

  it("draws nothing into a table since redrawn or left", async () => {
    for (const done of ["clear", "leave"] as const) {
      const t = table();
      t.draw();
      if (done === "clear") t.clear();
      else t.layout.leave!();
      t.arrive();
      await later();
      expect(t.ground.drawMats, done).not.toHaveBeenCalled();
    }
  });

  it("asks again, after a wait, when the code does not come", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const made = fakeScene();
    const loads = vi.fn(() => Promise.reject(new Error("offline")));
    const layout = playmatLayout({} as TableLayout, loads);
    const draw = () => layout.drawGround!(made.scene, layoutOf(layout), SCREEN);
    draw();
    await later();
    draw();
    expect(loads).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2_000);
    draw();
    expect(loads).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});
