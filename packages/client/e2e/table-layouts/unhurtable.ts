import { expect, type Page } from "@playwright/test";
import { findText, settle, trackPageErrors } from "../helpers.js";
import { openApp } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";

export const UNHURTABLE = /can't be hurt/i;

/**
 * What stands on the table with Kingpin, whom nothing can hurt while his side says so: its texts, and the health bars'.
 */
async function kingpinTable(page: Page, layout: string, villainLabels: "health" | "above" | "below") {
  const errors = trackPageErrors(page);
  await keepLayoutIn(page, layout);
  await page.addInitScript((labels) => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, villainLabels: labels }));
  }, villainLabels);
  await openApp(page, "screen=board&unlock=all&scenario=kingpin&deck=drs-protection&seed=3", { landing: "Board" });
  await settle(page);
  const texts = await findText(page, "", "Board");
  const health = texts.filter(({ text }) => /^\s*\/\s*\d+/.test(text));
  expect(health.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  return { said: texts.filter(({ text }) => UNHURTABLE.test(text)), health };
}

/** Every "Can't be hurt" on the table, true where it stands on the line of his health. */
export async function unhurtableSaid(
  page: Page,
  layout: string,
  labels: "health" | "above" | "below" = "health",
): Promise<readonly boolean[]> {
  const { said, health } = await kingpinTable(page, layout, labels);
  return said.map((words) => health.some((bar) => Math.abs(bar.y - words.y) < 12 && Math.abs(bar.x - words.x) < 160));
}

/**
 * How far over his health the one "Can't be hurt" stands with the Villain's labels setting at `labels`; under it, below
 * 0.
 */
export async function unhurtableRise(page: Page, layout: string, labels: "above" | "below"): Promise<number> {
  const { said, health } = await kingpinTable(page, layout, labels);
  expect(said).toHaveLength(1);
  const [words] = said;
  const nearest = [...health].sort((a, b) => Math.abs(a.x - words!.x) - Math.abs(b.x - words!.x))[0]!;
  return nearest.y - words!.y;
}
