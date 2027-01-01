import { expect, test, type Page } from "@playwright/test";
import {
  clickFocus,
  guideStepId,
  installPageHelpers,
  settle,
  startTutorialAtFirstPlay,
  trackPageErrors,
  waitFor,
} from "./helpers.js";
import { gameFacts, hook } from "./wave6-helpers-b.js";

/**
 * The tutorial's held gate names the taught action, not the characters that action then asks about, so a keyboard or
 * pad has to reach them the same way a tap does (#554): Attack's "who goes first" picker, answered on the card.
 */

const focused = (page: Page): Promise<string | null> => hook<string>(page, "__mcBoardDebug", "focusedKey");

/** Sends `TUTORIAL_SCRIPT[from..to - 1]` through the store the guide watches. */
const playScript = (page: Page, from: number, to: number): Promise<void> =>
  page.evaluate(
    async ([start, end]) => {
      const [{ appSession }, { TUTORIAL_SCRIPT }] = (await Promise.all([
        import("/src/session.ts"),
        import("/src/guide/tutorial-config.ts"),
      ])) as unknown as [
        { appSession: () => { store: { dispatch(command: unknown): Promise<unknown> } } },
        { TUTORIAL_SCRIPT: readonly unknown[] },
      ];
      for (const command of TUTORIAL_SCRIPT.slice(start, end)) await appSession().store.dispatch(command);
    },
    [from, to] as const,
  );

test("Tab and Enter pick Black Cat on the table for the tutorial's attack step", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await installPageHelpers(page);
  await page.goto("/");
  await startTutorialAtFirstPlay(page);
  await waitFor(async () => (await guideStepId(page)) === "play-aunt-may" || null, "the first play");

  // Lesson 3's plays and lesson 4's flip (`TUTORIAL_SCRIPT[1..4]`), through the store the guide watches.
  await playScript(page, 1, 5);
  await waitFor(async () => (await guideStepId(page)) === "attack-with-black-cat" || null, "the attack step");
  await settle(page);

  await clickFocus(page, "basic:attack");
  await settle(page);
  await waitFor(
    async () => {
      if ((await focused(page)) === "card:i4") return true;
      await page.keyboard.press("Tab");
      return null;
    },
    "Tab reaches Black Cat",
    15000,
  );
  await page.keyboard.press("Enter");
  await waitFor(async () => (await guideStepId(page)) === "attack-with-spidey" || null, "Black Cat attacks", 15000);
  expect(errors).toEqual([]);
});

test("the keys alone answer Spider-Sense and choose a defender in the villain phase", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await installPageHelpers(page);
  await page.goto("/");
  await startTutorialAtFirstPlay(page);
  await waitFor(async () => (await guideStepId(page)) === "play-aunt-may" || null, "the first play");
  await playScript(page, 1, 9);
  await waitFor(async () => (await guideStepId(page)) === "villain-phase-order" || null, "his turn", 30000);

  // Enter only on what has the focus: a press too many would answer the next question unseen.
  const press = async (hooks: string, key: string): Promise<void> => {
    await settle(page);
    await waitFor(
      async () => {
        if ((await hook<string>(page, hooks, "focusKey"))?.startsWith(key)) return true;
        await page.keyboard.press("Tab");
        return null;
      },
      `Tab reaches ${key}`,
      15000,
    );
    await page.keyboard.press("Enter");
  };
  const reaches = (step: string): Promise<unknown> =>
    waitFor(async () => (await guideStepId(page)) === step || null, step, 30000);

  await press("__mcVillainPhaseDebug", "guide-primary");
  await reaches("spider-sense");
  await press("__mcVillainPhaseDebug", "interrupt:");
  await reaches("declare-defender");
  await press("__mcChoiceDebug", "option:i4");
  await press("__mcChoiceDebug", "confirm");
  // Black Cat takes the whole hit and is defeated.
  await waitFor(
    async () => (await gameFacts<boolean>(page, `(s) => s.game.players[0].discard.includes("i4")`)) || null,
    "Black Cat defends",
    30000,
  );
  expect(errors).toEqual([]);
});
