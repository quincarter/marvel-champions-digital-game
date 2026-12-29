import type { Page } from "@playwright/test";
import * as phase from "../villain-helpers.js";
import { LAYOUT } from "./helpers.js";

export * from "../villain-helpers.js";

/** Every visit: this layout, and a phase that waits for each press. */
export const manualPhase = (page: Page, extra?: Record<string, unknown>) => phase.manualPhase(page, LAYOUT, extra);
