import { expect, type Page } from "@playwright/test";
import { findText, settle, trackPageErrors } from "../helpers.js";
import { gameFacts, openApp } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";

/**
 * The Labels on cards setting (#659) on a table with three cards attached to the villain: whether the hero's form and
 * aspect are written on it, and how many of the attached cards have their names written along their edges.
 */
export async function labelsOn(
  page: Page,
  layout: string,
  cardLabels: boolean,
): Promise<{ readonly names: number; readonly form: boolean }> {
  const errors = trackPageErrors(page);
  await keepLayoutIn(page, layout);
  await page.addInitScript((labels) => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, cardLabels: labels }));
  }, cardLabels);
  await openApp(page, "screen=board&unlock=all&fixture=villain-stack", { landing: "Board" });
  await settle(page);
  const attached = await gameFacts<string[]>(
    page,
    "(s) => s.game.instances[s.game.villains[0].instanceId].attachments.map((i) => s.game.cardPool[s.game.instances[i].cardId].name)",
  );
  expect(attached).toHaveLength(3);
  const said = await Promise.all(attached.map((name) => findText(page, name, "Board")));
  const form = [...(await findText(page, "Alter-ego ·", "Board")), ...(await findText(page, "Hero ·", "Board"))];
  expect(errors).toEqual([]);
  return { names: said.filter((found) => found.length > 0).length, form: form.length > 0 };
}
