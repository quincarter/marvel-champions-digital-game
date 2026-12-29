import { test } from "@playwright/test";
import { densityChangesTheTable } from "../table-density.js";
import { LAYOUT } from "./helpers.js";

test("Table density changes a tablet's table between whole cards and pictures", async ({ page }) =>
  densityChangesTheTable(page, LAYOUT));
