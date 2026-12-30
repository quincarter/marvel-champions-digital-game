import { expect, it, vi } from "vitest";
import type { CharacterPanel } from "../../../view/board-model.js";
import type { BoardDrawContext } from "../context.js";
import type { ComicBarReading } from "./comic-bar.js";
import { drawHealthBar } from "./health-bar.js";

const shown = vi.hoisted(() => [] as unknown[]);
vi.mock("./comic-bar.js", () => ({
  ComicBar: class {
    show(reading: unknown): void {
      shown.push(reading);
    }
  },
}));
vi.mock("../../../ui/bound-tween.js", () => ({ countTween: () => undefined }));

/** What the bar of a minion with 3 hit points left of 3 reads. */
function barOf(panel: Partial<CharacterPanel>): ComicBarReading {
  shown.length = 0;
  const ctx = { scene: {}, motion: { hpTick: () => null } } as unknown as BoardDrawContext;
  const minion = { cardType: "minion", hp: { current: 3, max: 3 }, stats: [], statuses: [], ...panel };
  drawHealthBar(ctx, { x: 0, y: 0, width: 80, height: 16 }, minion as unknown as CharacterPanel);
  return shown[0] as ComicBarReading;
}

it("has the shield of a minion nothing can hurt, and of no other", () => {
  expect(barOf({ unhurtable: true })).toMatchObject({ number: "3", shield: "Can't be hurt" });
  expect(barOf({}).shield).toBeUndefined();
});
