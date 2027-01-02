import { describe, expect, it } from "vitest";
import { screenRect } from "./screen-rect.js";

describe("the whole screen as a rect", () => {
  it("reads a size whose sides are getters, as Phaser's are", () => {
    class Size {
      get width(): number {
        return 1440;
      }
      get height(): number {
        return 900;
      }
    }
    expect(screenRect(new Size())).toEqual({ x: 0, y: 0, width: 1440, height: 900 });
  });
});
