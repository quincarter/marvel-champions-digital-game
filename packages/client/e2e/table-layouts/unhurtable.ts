import { expect, type Page } from "@playwright/test";
import { findText, settle, trackPageErrors } from "../helpers.js";
import { openApp } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";

export const UNHURTABLE = /can't be hurt/i;

/**
 * Kingpin, whom nothing can hurt while his side says so: every "Can't be hurt" on the table, true where it stands on the
 * line of his health.
 */
export async function unhurtableSaid(page: Page, layout: string): Promise<readonly boolean[]> {
  const errors = trackPageErrors(page);
  await keepLayoutIn(page, layout);
  await openApp(page, "screen=board&unlock=all&scenario=kingpin&deck=drs-protection&seed=3", { landing: "Board" });
  await settle(page);
  const texts = await findText(page, "", "Board");
  const health = texts.filter(({ text }) => /^\s*\/\s*\d+/.test(text));
  expect(health.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  return texts
    .filter(({ text }) => UNHURTABLE.test(text))
    .map((words) => health.some((bar) => Math.abs(bar.y - words.y) < 12 && Math.abs(bar.x - words.x) < 160));
}
