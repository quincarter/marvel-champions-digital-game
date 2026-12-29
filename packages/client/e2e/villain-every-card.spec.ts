import { expect, test, type Page } from "@playwright/test";
import { isSceneUp, pressKey, trackPageErrors, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";
import { clickStop, hasStop, scrollStopIntoView, waitForScene } from "./wave6-helpers-a.js";

/**
 * Every card the villain brings, before the game (#1387): Choose a scenario's "Every card ▸" under the picked scenario's
 * sets, and the CARDS chip on the villain's own set in Set the table, open one sheet with the villain's stages, the main
 * scheme's stages and the scenario's own set, each under its heading. Escape closes it and the screen under it answers
 * again.
 */

/** The sheet's own words: the texts drawn in the set-cards overlay now. */
const sheetTexts = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    interface Obj {
      type?: string;
      text?: string;
      list?: Obj[];
    }
    const game = (
      window as unknown as { __mcGame: { scene: { getScene(k: string): { children: { list: Obj[] } } | null } } }
    ).__mcGame;
    const found: string[] = [];
    const walk = (o: Obj): void => {
      if (o.type === "Text" && o.text) found.push(o.text);
      for (const child of o.list ?? []) walk(child);
    };
    for (const child of game.scene.getScene("SetCardsOverlay")?.children.list ?? []) walk(child);
    return found;
  });

async function expectRhinoSheet(page: Page): Promise<void> {
  await waitForScene(page, "SetCardsOverlay");
  const texts = await waitFor(async () => {
    const now = await sheetTexts(page);
    return now.some((text) => text.includes("Rhino III")) ? now : null;
  }, "the sheet lists Rhino's stages");
  expect(texts.some((text) => /Rhino · every card/i.test(text))).toBe(true);
  expect(texts).toContain("Villain and main scheme");
  expect(texts).toEqual(expect.arrayContaining(["Rhino I", "Rhino II", "Rhino III"]));
  expect(texts.some((text) => text.endsWith(" 1B"))).toBe(true);
  expect(texts).toContain("Sandman");
  await pressKey(page, "Escape");
  await waitFor(async () => ((await isSceneUp(page, "SetCardsOverlay")) ? null : true), "the sheet closes");
}

test("Choose a scenario's Every card and Set the table's CARDS open every card Rhino brings (#1387)", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);

  await openApp(page, "screen=scenario-select&unlock=all", { landing: "ScenarioSelect" });
  // A narrow screen folds the stages panel into a bar: open it for the button.
  if (await hasStop(page, "stages-toggle", "ScenarioSelect")) await clickStop(page, "stages-toggle", "ScenarioSelect");
  await waitFor(async () => ((await hasStop(page, "scenario-cards", "ScenarioSelect")) ? true : null), "Every card");
  await scrollStopIntoView(page, "scenario-cards", "ScenarioSelect");
  await clickStop(page, "scenario-cards", "ScenarioSelect");
  await expectRhinoSheet(page);

  await openApp(page, "screen=table-setup", { landing: "Setup" });
  await waitFor(async () => ((await hasStop(page, "modular:villain-cards", "Setup")) ? true : null), "CARDS chip");
  await scrollStopIntoView(page, "modular:villain-cards", "Setup");
  await clickStop(page, "modular:villain-cards", "Setup");
  await expectRhinoSheet(page);
  expect(errors).toEqual([]);
});

test("Each of the Wrecking Crew brings a set, so Set the table's CARDS chip stands apart from them and opens all four (#1387)", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await openApp(page, "unlock=all&screen=table-setup&scenario=breakout", { landing: "Setup" });
  await waitFor(async () => ((await hasStop(page, "modular:villain-cards", "Setup")) ? true : null), "CARDS chip");
  await scrollStopIntoView(page, "modular:villain-cards", "Setup");
  await clickStop(page, "modular:villain-cards", "Setup");
  await waitForScene(page, "SetCardsOverlay");
  const texts = await waitFor(async () => {
    const now = await sheetTexts(page);
    return now.some((text) => text.startsWith("Bulldozer")) ? now : null;
  }, "the sheet lists the Wrecking Crew");
  for (const name of ["Wrecker", "Thunderball", "Piledriver", "Bulldozer"])
    expect(
      texts.some((text) => text.startsWith(name)),
      name,
    ).toBe(true);
  await pressKey(page, "Escape");
  await waitFor(async () => ((await isSceneUp(page, "SetCardsOverlay")) ? null : true), "the sheet closes");
  expect(errors).toEqual([]);
});
