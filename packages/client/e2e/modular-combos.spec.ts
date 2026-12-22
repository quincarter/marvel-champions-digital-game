import { expect, test, type Page } from "@playwright/test";
import { clickText, findText, installPageHelpers, pressHookStop, settle, trackPageErrors, waitFor } from "./helpers.js";
import { answerModNotice, serveCatalog, stageCatalog } from "./pack-catalog-helpers.js";
import { clickStop, hasStop, waitForScene } from "./wave6-helpers-a.js";
import { hook, openApp, quietGuide } from "./wave6-helpers-b.js";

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

test("a delete the device cannot write says so, keeps the row asking, and goes through when pressed again", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = trackPageErrors(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-modular-combos",
      JSON.stringify([
        { id: "d1", name: "Doomed", setIds: ["legions_of_hydra"], setNames: ["Legions of Hydra"], savedAt: 1 },
      ]),
    ),
  );
  await open(page);
  await pressHookStop(page, HOOK, "modular:combo-load");
  await dialogButton(page, "Delete").click();
  // Storage refuses the write (full, or blocked by the browser).
  await page.evaluate(() => {
    const own = Storage.prototype.setItem;
    (window as unknown as { __restoreSetItem: () => void }).__restoreSetItem = () => {
      Storage.prototype.setItem = own;
    };
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === "mc-modular-combos") throw new DOMException("full", "QuotaExceededError");
      return own.call(this, key, value);
    };
  });
  await dialogButton(page, "Delete it").click();
  await expect(dialog(page).locator(".problem")).toHaveText("This device couldn't delete it. Try again.");
  await expect(dialog(page).getByText("Doomed")).toBeVisible();
  await expect(dialogButton(page, "Delete it")).toBeVisible();

  await page.evaluate(() => (window as unknown as { __restoreSetItem: () => void }).__restoreSetItem());
  await dialogButton(page, "Delete it").click();
  await expect(dialog(page).getByText("Nothing saved yet.")).toBeVisible();
  await expect(dialog(page).locator(".problem")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("mc-modular-combos"))).toBe("[]");
  expect(errors).toEqual([]);
});

test("a room's host saves and loads a combination on its Set up the table, and the kept table has it", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await openApp(page, "screen=room-lobby&as=host", { landing: "RoomLobby" });
  const lobby = page.locator('[data-scene="RoomLobby"] mc-room-lobby-page');
  await lobby.locator('[data-key="setup"]').first().click();
  await waitForScene(page, "ScenarioSelect");
  await waitFor(async () => (await hasStop(page, "scenario:rhino", "ScenarioSelect")) || null, "Rhino");
  await clickStop(page, "scenario:rhino", "ScenarioSelect");
  await settle(page);
  await clickStop(page, "next", "ScenarioSelect");
  await waitForScene(page, "Setup");
  await waitFor(
    async () =>
      ((await hook<{ key: string }[]>(page, HOOK, "stops")) ?? []).find((s) => s.key === "modular:combo-save") ?? null,
    "the Save chip",
    30_000,
  );
  await settle(page);
  const saved = (await picks(page))!;

  await pressHookStop(page, HOOK, "modular:combo-save");
  const field = dialog(page).locator("mc-text-field input");
  await field.click();
  await field.fill("Room night");
  await dialogButton(page, "Save").click();
  await expect(dialog(page)).toHaveCount(0);

  const options = (await hook<{ id: string; kind: string }[]>(page, HOOK, "options"))!;
  const other = options.find((o) => o.kind === "set" && !saved.includes(o.id))!.id;
  const keys = ((await hook<{ key: string }[]>(page, HOOK, "stops")) ?? []).map((s) => s.key);
  if (!keys.includes(`modular:${other}`)) {
    const group = keys.find((key) => key.startsWith("modulargroup:") && !key.endsWith(":recommended"))!;
    await pressHookStop(page, HOOK, group);
  }
  await pressHookStop(page, HOOK, `modular:${other}`);
  await waitFor(async () => ((await picks(page))?.includes(other) ? true : null), "the other set chosen", 5000);

  await pressHookStop(page, HOOK, "modular:combo-load");
  await dialogButton(page, "Load").click();
  await waitFor(
    async () => (JSON.stringify(await picks(page)) === JSON.stringify(saved) ? true : null),
    "the saved sets back",
    5000,
  );

  // The host's last button keeps the table for the room and leaves for the lobby (the dev lobby has no room behind it,
  // so where it lands is not this test's business: the kept table is).
  await pressHookStop(page, HOOK, "deal-it-out");
  const kept = await waitFor(
    () =>
      page.evaluate(async () => {
        const setup = (await import("/src/view/room-table-setup.ts")) as unknown as {
          roomDraft(): { modularSetIds: string[] | null } | null;
        };
        return setup.roomDraft()?.modularSetIds ?? null;
      }),
    "the table kept for the room",
    15_000,
  );
  expect(kept).toEqual(saved);
  expect(errors).toEqual([]);
});

test("a combination with a Mod Store pack's set loads it, and after the pack is removed names it as not available", async ({
  page,
  baseURL,
}, info) => {
  test.skip(info.project.name === "phone", "installs a pack; the picker itself is covered on the phone above");
  test.setTimeout(300_000);
  const PACK = "mephisto-nep";
  const SET = "mephisto-nep-blackheart";
  const errors = trackPageErrors(page);
  const staged = await stageCatalog(baseURL!, [PACK]);
  try {
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);
    // The first visit always opens the notice, a moment after the page: wait for it, or it covers Install.
    let visits = 0;
    const store = async () => {
      await page.goto(`/?screen=mod-store&pack=${PACK}`);
      await waitForScene(page, "ModStore");
      await answerModNotice(page, { optional: visits > 0 });
      visits += 1;
      await settle(page);
    };
    await store();
    await clickText(page, "INSTALL (", { sceneKey: "ModStore", timeoutMs: 30_000 });
    await waitFor(
      async () => ((await findText(page, "REMOVE", "ModStore")).length > 0 ? true : null),
      `${PACK} installs`,
      90_000,
    );

    // Choose the pack's set and save it.
    await open(page);
    await waitFor(
      async () => ((await hook<{ id: string }[]>(page, HOOK, "options")) ?? []).some((o) => o.id === SET) || null,
      "the pack's set on the picker",
      30_000,
    );
    await pressHookStop(page, HOOK, `modular:${SET}`);
    await waitFor(async () => ((await picks(page))?.includes(SET) ? true : null), "the pack's set chosen", 5000);
    const saved = (await picks(page))!;
    await pressHookStop(page, HOOK, "modular:combo-save");
    const field = dialog(page).locator("mc-text-field input");
    await field.click();
    await field.fill("Pack night");
    await dialogButton(page, "Save").click();
    await expect(dialog(page)).toHaveCount(0);

    // Another set, then the saved one back: the pack's set loads.
    const other = (await hook<{ id: string; kind: string }[]>(page, HOOK, "options"))!.find(
      (o) => o.kind === "set" && !saved.includes(o.id),
    )!.id;
    await pressHookStop(page, HOOK, `modular:${other}`);
    await waitFor(async () => ((await picks(page))?.includes(other) ? true : null), "the other set chosen", 5000);
    await pressHookStop(page, HOOK, "modular:combo-load");
    await dialogButton(page, "Load").click();
    await waitFor(
      async () => (JSON.stringify(await picks(page)) === JSON.stringify(saved) ? true : null),
      "the pack's set back",
      5000,
    );

    // Remove the pack: the combination is still listed under the set's saved name, and loading it says the set is gone.
    await store();
    await clickText(page, "REMOVE", { sceneKey: "ModStore", timeoutMs: 30_000 });
    await settle(page);
    await clickText(page, "FOR GOOD", { sceneKey: "ModStore", timeoutMs: 30_000 });
    await waitFor(
      async () => ((await findText(page, "INSTALL (", "ModStore")).length > 0 ? true : null),
      `${PACK} removed`,
      60_000,
    );
    await open(page);
    expect(((await hook<{ id: string }[]>(page, HOOK, "options")) ?? []).some((o) => o.id === SET)).toBe(false);
    await pressHookStop(page, HOOK, "modular:combo-load");
    await expect(dialog(page).getByText("Pack night")).toBeVisible();
    await expect(dialog(page).getByText("Blackheart")).toBeVisible();
    await dialogButton(page, "Load").click();
    await expect(page.locator("mc-setup-modulars .notice")).toContainText(
      "Not available for this scenario: Blackheart",
    );
    expect(await picks(page)).not.toContain(SET);
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
  }
});
