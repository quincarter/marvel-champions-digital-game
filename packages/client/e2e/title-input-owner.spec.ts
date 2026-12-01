import { expect, test, type Page } from "@playwright/test";
import { activeScenes, installPageHelpers, waitFor } from "./helpers.js";
import { installPad, PAD, padTap } from "./pad-e2e-helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * The Title page is held under a question or an overlay exactly as a scene is: its keys, its pad and its ring stay with
 * the question (`services/input-owner.ts`). With each one up, arrows and the pad's D-pad and A move and press nothing on the
 * Title, and no ring is drawn on it; once it is gone the Title answers again.
 */

const QUESTIONS: readonly (readonly [string, object])[] = [
  ["TutorialResumeConfirmOverlay", { title: "Resume?", body: "Body.", resumeLabel: "Resume tutorial", from: "Title" }],
  ["GlobalStatsPromptOverlay", {}],
  ["SyncSetupPromptOverlay", {}],
];

const titleState = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcFocusState: Record<string, () => { focus: string | null; ringShown: boolean }> })
      .__mcFocusState.Title!(),
  );

for (const [key, data] of QUESTIONS) {
  test(`${key}: arrows, the D-pad and A reach the question, never the Title under it`, async ({ page }) => {
    await installPageHelpers(page);
    await installPad(page);
    await openApp(page, "");
    // The Title has the keyboard first: a walk puts focus on a stop.
    await waitFor(
      async () => {
        await page.keyboard.press("ArrowDown");
        return (await titleState(page)).focus ? true : null;
      },
      "the Title takes a walk",
      8_000,
    );
    await page.evaluate(
      ([k, d]) => {
        const game = (window as unknown as { __mcGame: { scene: { run(key: string, data?: object): void } } }).__mcGame;
        const data = d as Record<string, unknown>;
        game.scene.run(k as string, data);
      },
      [key, data] as const,
    );
    await waitFor(async () => ((await activeScenes(page)).includes(key) ? true : null), `${key} is up`, 15_000);
    const before = await titleState(page);
    // Read after each input, while the question is still up.
    const heldByQuestion = async (input: string): Promise<void> => {
      const now = await titleState(page);
      // A question may clear the walk, but never moves it to another stop.
      expect(
        now.focus === null || now.focus === before.focus,
        `${input}: the Title focus did not move: ${before.focus} -> ${now.focus}`,
      ).toBe(true);
      expect(now.ringShown, `${input}: no ring on the Title under a question`).toBe(false);
      expect(await activeScenes(page), `${input}: nothing the Title offers was opened`).not.toContain("ScenarioSelect");
      expect(await activeScenes(page), `${input}: the question is still up`).toContain(key);
    };

    await page.keyboard.press("ArrowDown");
    await heldByQuestion("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await heldByQuestion("ArrowRight");
    await padTap(page, PAD.down);
    await heldByQuestion("D-pad down");
    await padTap(page, PAD.right);
    await heldByQuestion("D-pad right");
    // A last: it presses the question's own button, which may answer and close it. It never presses the Title's stop.
    await padTap(page, PAD.a);
    const afterA = await titleState(page);
    expect(
      afterA.focus === null || afterA.focus === before.focus,
      `A: the Title focus did not move: ${before.focus} -> ${afterA.focus}`,
    ).toBe(true);
    expect(await activeScenes(page), "A: nothing the Title offers was opened").not.toContain("ScenarioSelect");

    // Once the question is gone (answered by A, or closed here), the Title takes its input back.
    await page.evaluate((k) => {
      const game = (
        window as unknown as { __mcGame: { scene: { stop(key: string): void; isActive(key: string): boolean } } }
      ).__mcGame;
      if (game.scene.isActive(k)) game.scene.stop(k);
    }, key);
    await waitFor(async () => ((await activeScenes(page)).includes(key) ? null : true), `${key} is gone`, 15_000);
    await waitFor(
      async () => {
        await page.keyboard.press("ArrowDown");
        const now = await titleState(page);
        return now.focus && now.ringShown ? true : null;
      },
      "the Title answers again",
      8_000,
    );
  });
}
