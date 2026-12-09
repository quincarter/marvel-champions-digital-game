import { expect, test, type Page } from "@playwright/test";
import { pressHookStop, settle, trackPageErrors, waitFor } from "./helpers.js";
import { hook } from "./wave6-helpers-b.js";

/**
 * Saved modular set combinations on Set up the table (#1383): Save names the sets chosen now, Saved sets lists them,
 * and loading one puts its sets back for any villain, leaving out what the scenario cannot take and saying so.
 */

const HOOK = "__mcTableSetupDebug";

async function open(page: Page): Promise<void> {
  await page.goto("/?screen=table-setup&players=1");
  await waitFor(
    async () =>
      ((await hook<{ key: string }[]>(page, HOOK, "stops")) ?? []).find((s) => s.key === "deal-it-out") ?? null,
    "the deal button",
    30_000,
  );
  await settle(page);
}

const picks = (page: Page) => hook<string[]>(page, HOOK, "picks");
const dialog = (page: Page) => page.locator("mc-modular-combos-dialog");
const dialogButton = (page: Page, label: string) =>
  dialog(page).locator("mc-popup-button").filter({ hasText: label }).first();

test("saves the chosen sets under a name and loads them back after a change", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = trackPageErrors(page);
  await open(page);
  const saved = (await picks(page))!;
  expect(saved.length).toBeGreaterThan(0);

  await pressHookStop(page, HOOK, "modular:combo-save");
  const field = dialog(page).locator("mc-text-field input");
  await expect(field).toBeVisible();
  // A phone (and the rig's desktop, which reports touch) presses a text field before typing.
  await field.click();
  await field.fill("Hydra night");
  await dialogButton(page, "Save").click();
  await expect(dialog(page)).toHaveCount(0);

  // Pick another set by hand, then load the saved one back.
  const options = (await hook<{ id: string; kind: string }[]>(page, HOOK, "options"))!;
  const other = options.find((o) => o.kind === "set" && !saved.includes(o.id))!.id;
  // A phone folds the other groups: open the first folded one (the Core Set), where the other set sits.
  const keys = ((await hook<{ key: string }[]>(page, HOOK, "stops")) ?? []).map((s) => s.key);
  if (!keys.includes(`modular:${other}`)) {
    const group = keys.find((key) => key.startsWith("modulargroup:") && !key.endsWith(":recommended"))!;
    await pressHookStop(page, HOOK, group);
  }
  await pressHookStop(page, HOOK, `modular:${other}`);
  await waitFor(async () => ((await picks(page))?.includes(other) ? true : null), "the other set chosen", 5000);

  await pressHookStop(page, HOOK, "modular:combo-load");
  await expect(dialog(page).getByText("Hydra night")).toBeVisible();
  await dialogButton(page, "Load").click();
  await waitFor(
    async () => (JSON.stringify(await picks(page)) === JSON.stringify(saved) ? true : null),
    "the saved sets back",
    5000,
  );
  expect(errors).toEqual([]);
});

test("loading a combination this scenario cannot fully take leaves the rest out and says why", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = trackPageErrors(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-modular-combos",
      JSON.stringify([
        {
          id: "w1",
          name: "Too many",
          setIds: ["rhino", "legions_of_hydra", "masters_of_evil"],
          setNames: ["Rhino", "Legions of Hydra", "Masters of Evil"],
          savedAt: 1,
        },
      ]),
    ),
  );
  await open(page);
  await pressHookStop(page, HOOK, "modular:combo-load");
  await dialogButton(page, "Load").click();
  await waitFor(
    async () => (JSON.stringify(await picks(page)) === JSON.stringify(["legions_of_hydra"]) ? true : null),
    "only the first set that fits",
    5000,
  );
  const notice = page.locator("mc-setup-modulars .notice");
  await expect(notice).toContainText("Not available for this scenario: Rhino.");
  await expect(notice).toContainText("Masters of Evil");
  expect(errors).toEqual([]);
});

test("a swipe of the saved list that lifts on a Load button loads nothing (#227)", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a touch swipe");
  test.setTimeout(90_000);
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-modular-combos",
      JSON.stringify(
        Array.from({ length: 10 }, (_, i) => ({
          id: `c${i}`,
          name: `Combination ${i + 1}`,
          setIds: ["legions_of_hydra"],
          setNames: ["Legions of Hydra"],
          savedAt: i,
        })),
      ),
    ),
  );
  await open(page);
  const before = await picks(page);
  await pressHookStop(page, HOOK, "modular:combo-load");
  const loads = dialog(page).locator("mc-popup-button").filter({ hasText: "Load" });
  await expect(loads.nth(3)).toBeVisible();
  const from = (await loads.nth(3).boundingBox())!;
  const to = (await loads.nth(1).boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const end = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...start, id: 1 }] });
  for (let i = 1; i <= 8; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: start.x, y: start.y + ((end.y - start.y) * i) / 8, id: 1 }],
    });
  await page.waitForTimeout(150);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await settle(page);
  await expect(dialog(page)).toHaveCount(1);
  expect(await picks(page)).toEqual(before);
});
