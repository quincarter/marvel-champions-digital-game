import { expect, test } from "vitest";
import { plateWidth } from "./picture-tile.js";

test("a plate in capitals is given more room than the same words without", () => {
  expect(plateWidth("CAMPAIGN")).toBeGreaterThan(plateWidth("Campaign"));
});
