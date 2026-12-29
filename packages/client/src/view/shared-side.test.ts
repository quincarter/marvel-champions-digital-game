import { describe, expect, it } from "vitest";
import type { VillainPanel } from "./board-model.js";
import type { TableSide } from "./layout.js";
import { innerEdgeAt, isLowSide } from "./side-panel-layout.js";
import { sharedSide, sharesSide, villainSides } from "./shared-side.js";

const side = (height: number): TableSide => ({
  rect: { x: 1116, y: 50, width: 324, height },
  info: { x: 1180, y: 50 + height - 360, width: 250, height: 220 },
  lean: { edge: "left", by: 54 },
  behindBar: 46,
  card: { mode: "shown", under: "edge", peek: 20 },
});

describe("sharedSide", () => {
  it("keeps one slant down both parts, with the other villain over the active one", () => {
    const whole = side(850);
    const { other, main } = sharedSide(whole)!;
    expect(other.rect.y).toBe(whole.rect.y);
    expect(other.rect.y + other.rect.height).toBeLessThan(main.rect.y);
    expect(main.rect.y + main.rect.height).toBe(whole.rect.y + whole.rect.height);
    for (const part of [other, main])
      for (const y of [part.rect.y, part.rect.y + part.rect.height])
        expect(innerEdgeAt(part, y)).toBeCloseTo(innerEdgeAt(whole, y), 5);
  });

  it("leaves the active villain his card and numbers, and only the top part its picture behind the bar", () => {
    const whole = side(850);
    const { other, main } = sharedSide(whole)!;
    expect(main.info).toEqual(whole.info);
    expect(main.card).toEqual(whole.card);
    expect(main.behindBar).toBeUndefined();
    expect(other.behindBar).toBe(46);
    expect(isLowSide(other)).toBe(true);
    expect(other.info.y + other.info.height).toBeLessThan(other.rect.y + other.rect.height);
  });

  it("is not done where the side is too low for two faces", () => {
    expect(sharedSide(side(500))).toBeNull();
  });
});

describe("sharesSide", () => {
  const villain = (id: string, defeated = false): VillainPanel =>
    ({ panel: { instanceId: id }, defeated }) as unknown as VillainPanel;

  it("is the only other villain still in play", () => {
    const [active, other, out] = [villain("a"), villain("b"), villain("c", true)];
    const table = (...villains: VillainPanel[]) => ({ villain: active.panel, villains });
    expect(sharesSide(table(active, other, out))).toBe(other);
    expect(sharesSide(table(active, out))).toBeNull();
    expect(sharesSide(table(active, other, villain("d")))).toBeNull();
    expect(sharesSide({ villain: null, villains: [other] })).toBeNull();
  });

  it("is drawn on the side or in the row, never both and never neither", () => {
    const [active, other] = [villain("a"), villain("b")];
    const model = { villain: active.panel, villains: [active, other] };
    for (const height of [500, 850]) {
      const { other: onSide, rowModel } = villainSides({ hero: side(height), villain: side(height) }, model);
      expect(rowModel.villains.includes(other)).toBe(onSide === null);
    }
  });
});
