import { expect, test, type Page } from "@playwright/test";
import { activeScenes, pressKey, trackPageErrors, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Play online is one custom element, `mc-online-page`, a routed page (`views/online/mc-online-route`), and its name prompt is a
 * dialog element above it (`scenes/online-name.ts`): the keyboard walks the same stops with the DOM focus ring, Enter
 * presses the focused one, Escape backs out of the prompt and then the screen.
 */

/** Play online is a routed page in the shell's outlet; its name prompt is an overlay in `#mc-ui`. */
const page_ = (page: Page, scene: string, tag: string) =>
  page.locator(`${scene === "Online" ? "" : "#mc-ui "}[data-scene="${scene}"] ${tag}`);

const focusOf = (page: Page, scene: string) =>
  page.evaluate(
    (key) =>
      (window as unknown as { __mcFocusState: Record<string, () => { focus: string | null; ringShown: boolean }> })
        .__mcFocusState[key]!(),
    scene,
  );

test("Play online is a page the keyboard walks, the name prompt stacks above it, and Escape backs out", async ({
  page,
}) => {
  const errors = trackPageErrors(page);
  await openApp(page, "screen=online", { landing: "Online" });
  const online = page_(page, "Online", "mc-online-page");
  await expect(online).toBeVisible();
  await expect(online.locator('[data-stop="host"]')).toBeVisible();
  await expect(online.locator('[data-stop="join"]')).toBeVisible();

  // The keyboard walks the stops in order (Tab); the ring is drawn in the DOM, over the page. The public room list
  // (#885) adds its search and Filters stops (and the chips, while Filters is open), so the walk takes more than ten
  // presses to come round.
  const seen: string[] = [];
  let focus: string | null = null;
  for (let i = 0; i < 30; i++) {
    await pressKey(page, "Tab");
    const state = await focusOf(page, "Online");
    focus = state.focus;
    if (focus && !seen.includes(focus)) seen.push(focus);
    if (focus === "name" && seen.includes("join")) break;
  }
  expect(seen).toEqual(expect.arrayContaining(["name", "server", "host", "code", "join"]));
  expect((await focusOf(page, "Online")).ringShown).toBe(true);
  await expect(page.locator("#mc-ui .mc-focus-ring").last()).toBeVisible();

  // The name stop opens the prompt (no name is set yet): its dialog sits above Play online's, which stays shown.
  expect(focus).toBe("name");
  await pressKey(page, "Enter");
  const prompt = page_(page, "OnlineNameOverlay", "mc-online-name-dialog");
  await expect(prompt).toBeVisible();
  await expect(prompt.locator('[data-stop="continue"]')).toBeVisible();
  await expect(online).toBeVisible();

  // The prompt opens with the caret in its name field: the first Escape only leaves the field, the second closes the
  // prompt. The next one leaves for the Title and the page goes with the screen.
  await expect(prompt.locator("input")).toBeFocused();
  await pressKey(page, "Escape");
  await expect(prompt.locator("input")).not.toBeFocused();
  await expect(prompt).toBeVisible();
  await pressKey(page, "Escape");
  await expect(prompt).toHaveCount(0, { timeout: 10000 });
  await expect(online).toBeVisible();
  await pressKey(page, "Escape");
  await waitFor(async () => ((await activeScenes(page)).includes("Title") ? true : null), "back on the Title", 10000);
  await expect(page.locator('[data-scene="Online"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the name prompt's Continue needs a name", async ({ page }) => {
  const errors = trackPageErrors(page);
  await openApp(page, "screen=online", { landing: "Online" });
  const online = page_(page, "Online", "mc-online-page");
  await expect(online.locator('[data-stop="name"]')).toContainText(/set a name/i);
  await online.locator('[data-stop="name"]').click();
  const prompt = page_(page, "OnlineNameOverlay", "mc-online-name-dialog");
  await expect(prompt).toBeVisible();
  await prompt.locator('[data-stop="continue"]').click();
  await expect(prompt).toContainText("Type a name");
  await prompt.locator('[data-stop="cancel"]').click();
  await expect(prompt).toHaveCount(0, { timeout: 10000 });
  expect(errors).toEqual([]);
});

test("a pasted join link is tidied in the code field and Enter in it tries the join", async ({ page }) => {
  const errors = trackPageErrors(page);
  await openApp(page, "screen=online", { landing: "Online" });
  const online = page_(page, "Online", "mc-online-page");
  const code = online.locator('[data-stop="code"] input');
  await code.fill("ab c-d2");
  await expect(code).toHaveValue("ABCD2");
  // Not a room code yet: Enter says so on the page instead of opening a room.
  await code.press("Enter");
  await expect(online).toContainText("That is not a room code");
  expect(errors).toEqual([]);
});
