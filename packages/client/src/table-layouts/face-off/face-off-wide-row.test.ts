import { beforeAll, describe, expect, it, vi } from "vitest";
import { minionsLie } from "../../view/minions-lie.js";
import { chooseTableLayout } from "../index.js";
import { wideRow, wideRowKeepsSizes } from "../wide-rows-cases.js";

// The entrance's sound brings in the whole app, seconds of code the first hook would wait for.
vi.mock("../../audio/landing-sound.js", () => ({ landingSound: () => ({ at() {}, end() {} }) }));

describe("Face-off's villain row on an ultrawide table", () => {
  // Over half a minute where every file of the folder reads the layout for the first time at once.
  beforeAll(async () => {
    expect(await chooseTableLayout("face-off")).toBe("face-off");
  }, 120_000);

  wideRowKeepsSizes(true);

  it("turns a pile of minions into whole cards beside his opened attachments", () => {
    const row = { minions: 4, others: 1, environments: 1, attached: 1, out: "attached" } as const;
    const { usual, wide } = wideRow([2200, 900], row, true);
    expect(minionsLie(usual.layout.minionArea, 4, false).mode).toBe("stack");
    expect(minionsLie(wide.layout.minionArea, 4, false).mode).toBe("whole");
  });
});
