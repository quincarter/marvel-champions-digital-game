import { describe, expect, it } from "vitest";
import { SCENES } from "../keys.js";
import { screensUnder } from "./screen-takeover.js";

const self = SCENES.howToPlay;

describe("screensUnder", () => {
  it("finds the routed screens still up beside the hub, and leaves overlays and chrome alone", () => {
    expect(screensUnder(self, [SCENES.boot, SCENES.music, SCENES.board, self, SCENES.settings])).toEqual([
      SCENES.board,
    ]);
    expect(screensUnder(self, [SCENES.title, self])).toEqual([SCENES.title]);
    expect(screensUnder(self, [SCENES.music, self])).toEqual([]);
  });
});
