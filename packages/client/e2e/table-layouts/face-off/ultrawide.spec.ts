import { expect } from "@playwright/test";
import { rectOf } from "../layout-helpers.js";
import { ultrawideTable } from "../ultrawide.js";

ultrawideTable("face-off", async (page) => {
  // The piles beside them are as tall as their row makes them.
  expect((await rectOf(page, "encounter")).width).toBeGreaterThan(84);
});
