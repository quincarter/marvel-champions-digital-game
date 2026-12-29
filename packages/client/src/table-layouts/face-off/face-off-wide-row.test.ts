import { beforeAll, describe, expect } from "vitest";
import { chooseTableLayout } from "../index.js";
import { wideRowKeepsSizes } from "../wide-rows-cases.js";

describe("Face-off's villain row on an ultrawide table", () => {
  beforeAll(async () => {
    expect(await chooseTableLayout("face-off")).toBe("face-off");
  }, 30_000);

  wideRowKeepsSizes(true);
});
