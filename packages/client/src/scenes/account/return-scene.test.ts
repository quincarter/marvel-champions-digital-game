import { describe, expect, it } from "vitest";
import { SCENES } from "../keys.js";
import { accountReturnScene } from "./return-scene.js";

describe("accountReturnScene", () => {
  const up = () => true;
  it("returns a panel that is up", () => {
    expect(accountReturnScene({ kind: "panel", scene: SCENES.title }, up)).toBe(SCENES.title);
  });
  it("hides the button over Account, so its Back never points at itself", () => {
    expect(accountReturnScene({ kind: "panel", scene: SCENES.account }, up)).toBeNull();
  });
  it("hides it on the table and for a panel that is not up", () => {
    expect(accountReturnScene({ kind: "table", scene: SCENES.board }, up)).toBeNull();
    expect(accountReturnScene({ kind: "panel", scene: SCENES.title }, () => false)).toBeNull();
  });
});
