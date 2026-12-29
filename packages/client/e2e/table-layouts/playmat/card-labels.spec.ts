import { expect, test, type Page } from "@playwright/test";
import { findText, settle, trackPageErrors } from "../../helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { keepLayout, laidOut } from "./helpers.js";

/** The Labels on cards setting (#659): the names over the villain's attached cards and the form on your hero's card. */

async function tableWith(page: Page, cardLabels: boolean): Promise<{ readonly names: number; readonly form: number }> {
  await keepLayout(page);
  await page.addInitScript((labels) => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, cardLabels: labels }));
  }, cardLabels);
  await openApp(page, "screen=board&unlock=all&fixture=villain-stack", { landing: "Board" });
  await laidOut(page);
  await settle(page);
  const attached = await gameFacts<string[]>(
    page,
    "(s) => s.game.instances[s.game.villains[0].instanceId].attachments.map((i) => s.game.cardPool[s.game.instances[i].cardId].name)",
  );
  expect(attached).toHaveLength(3);
  const said = await Promise.all(attached.map((name) => findText(page, name, "Board")));
  const form = [...(await findText(page, "Alter-ego ·", "Board")), ...(await findText(page, "Hero ·", "Board"))];
  return { names: said.filter((found) => found.length > 0).length, form: form.length };
}

for (const cardLabels of [true, false])
  test(`with the labels ${cardLabels ? "on the cards are named" : "off nothing is written over them"}`, async ({
    page,
  }) => {
    const errors = trackPageErrors(page);
    const { names, form } = await tableWith(page, cardLabels);
    expect(names > 0, "names over the attached cards").toBe(cardLabels);
    expect(form > 0, "the hero's form and aspect").toBe(cardLabels);
    expect(errors).toEqual([]);
  });
