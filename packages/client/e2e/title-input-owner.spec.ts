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

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await padTap(page, PAD.down);
    await padTap(page, PAD.a);
    await padTap(page, PAD.right);

    const after = await titleState(page);
    // A question may clear the walk, but never moves it to another stop.
    expect(
      after.focus === null || after.focus === before.focus,
      `the Title focus did not move: ${before.focus} -> ${after.focus}`,
    ).toBe(true);
    expect(after.ringShown, "no ring on the Title under a question").toBe(false);
    expect(await activeScenes(page), "nothing the Title offers was opened").not.toContain("ScenarioSelect");
  });
}
