import { expect, test, type Page } from "@playwright/test";
import { keepLayoutIn } from "./table-layouts/layout-helpers.js";
import {
  activeScenes,
  clickText,
  findText,
  guideStepId,
  installPageHelpers,
  pressAt,
  settle,
  startTutorialFromTitle,
  trackPageErrors,
  type Rect,
} from "./helpers.js";

/**
 * The whole tutorial (`docs/guided-mode.md` §5.1), played the way a beginner plays it: this only ever presses what the
 * guide points at, "Got it", the answer the lesson names and the buttons that close a screen. So it fails when a
 * lesson points at nothing, at the wrong thing, or at something the player cannot press.
 */

/** Every step of the eleven lessons, in order. */
const STEPS = [
  ...["table-villain", "table-scheme", "table-identity", "table-hand", "table-encounter"],
  ...["play-aunt-may", "play-black-cat", "play-interrogation-room"],
  ...["flip", "attack-with-black-cat", "attack-with-spidey"],
  ...["end-turn", "keep-your-cards"],
  ...["villain-phase-order", "spider-sense", "declare-defender"],
  ...["spotlight-scheme", "thwart"],
  ...["play-web-kick", "why-keep-cards"],
  ...["end-turn-again", "boost-cards", "take-the-hit", "play-backflip", "encounter-choice"],
  ...["spotlight-minion", "play-jessica", "attack-bomber", "interrogation-room", "attack-with-jessica"],
  ...["flip-back", "aunt-may-heals", "play-web-shooter", "turn-in-short"],
];

/** The option each lesson's words name, where the game asks a question. */
const ANSWERS: Readonly<Record<string, string>> = {
  "declare-defender": "i4",
  "take-the-hit": "decline",
  "encounter-choice": "0",
  "interrogation-room": "i27:01063.interrogation-room-response",
};
/** The interrupts, each on its own button in the villain phase. */
const INTERRUPTS: Readonly<Record<string, string>> = {
  "spider-sense": "USE SPIDER-SENSE",
  "boost-cards": "USE SPIDER-SENSE",
  "play-backflip": "PLAY BACKFLIP",
};

const hook = <T>(page: Page, name: string, method: string, ...args: unknown[]): Promise<T | null> =>
  page.evaluate(
    ([from, call, given]) => {
      const debug = (window as unknown as Record<string, Record<string, (...a: unknown[]) => unknown> | undefined>)[
        from
      ];
      return (debug?.[call]?.(...given) ?? null) as T | null;
    },
    [name, method, args] as const,
  ) as Promise<T | null>;

const pressRect = (page: Page, rect: Rect, across = 0.5): Promise<void> =>
  pressAt(page, rect.x + rect.width * across, rect.y + rect.height / 2, { verify: false });

/** Presses the last button drawn whose label is `word`, or matches `label`, if one is up. */
async function pressLabel(
  page: Page,
  word: string,
  sceneKey?: string,
  label = new RegExp(`^${word}$`, "i"),
): Promise<boolean> {
  const button = (await findText(page, word, sceneKey)).filter((found) => label.test(found.text.trim())).at(-1);
  if (button) await pressAt(page, button.x, button.y, { verify: false });
  return button !== undefined;
}

/** One press of what the guide, or the screen over the table, asks for. */
async function followTheGuide(page: Page, step: string | null, scenes: readonly string[]): Promise<void> {
  if (scenes.includes("RoundDebriefOverlay")) {
    const next = (await hook<{ nextRound?: Rect }>(page, "__mcRoundDebriefDebug", "layout"))?.nextRound;
    if (next) await pressRect(page, next);
    return;
  }
  const sheet = scenes.includes("ChoiceOverlay") || scenes.includes("VillainPhaseOverlay");
  if (await pressLabel(page, "Got it", sheet ? undefined : "Board")) return;
  if (scenes.includes("InspectOverlay")) {
    // Aunt May's ability, by name.
    if (await pressLabel(page, "exhaust", "InspectOverlay", /^.{0,20}exhaust$/i)) return;
    await pressLabel(page, "Play", "InspectOverlay", /^Play\b.{0,20}$/i);
    return;
  }
  const interrupt = step ? INTERRUPTS[step] : undefined;
  if (interrupt && (await findText(page, interrupt, "VillainPhaseOverlay")).length > 0)
    await expect
      .poll(async () => (await findText(page, "Guide pick", "VillainPhaseOverlay")).length)
      .toBeGreaterThan(0);
  if (interrupt && (await pressLabel(page, interrupt))) return;
  if (scenes.includes("ChoiceOverlay")) {
    const answer = step ? ANSWERS[step] : undefined;
    const picked = (await hook<string[]>(page, "__mcChoiceDebug", "selected")) ?? [];
    const option = answer ? await hook<Rect>(page, "__mcChoiceDebug", "optionRect", answer) : null;
    if (option && !picked.includes(answer!)) return pressRect(page, option);
    // "Discard any cards?": the lessons keep both.
    if (picked.length === 0 && (await pressLabel(page, "Keep all", "ChoiceOverlay"))) return;
    if (picked.length === 0 && (await pressLabel(page, "Decline", "ChoiceOverlay"))) return;
    if (await pressLabel(page, "Confirm", "ChoiceOverlay", /^Confirm\b/i)) return;
  }
  if (scenes.includes("EndTurnConfirmOverlay")) {
    await clickText(page, "End turn", { sceneKey: "EndTurnConfirmOverlay" });
    return;
  }
  if (scenes.includes("VillainPhaseOverlay")) {
    const close = await hook<Rect>(page, "__mcVillainPhaseDebug", "continueRect");
    if (close) await pressRect(page, close);
    return;
  }
  const target = await hook<Rect>(page, "__mcBoardDebug", "guideAnchorRect");
  // Loose hand cards overlap: a card shows its left edge whatever lies over the rest of it.
  const handCard = target && target.y > page.viewportSize()!.height * 0.72 && target.height > target.width;
  if (target) await pressRect(page, target, handCard ? 0.14 : 0.5);
}

async function playTheTutorial(page: Page): Promise<void> {
  const errors = trackPageErrors(page);
  await installPageHelpers(page);
  await page.goto("/");
  await startTutorialFromTitle(page);

  const seen: string[] = [];
  let debriefs = 0;
  let inDebrief = false;
  let last = "";
  let same = 0;
  for (;;) {
    await settle(page, { maxMs: 900 });
    if ((await findText(page, "Tutorial complete")).length > 0) break;
    const scenes = await activeScenes(page);
    const step = await guideStepId(page);
    if (step && seen.at(-1) !== step) seen.push(step);
    const debrief = scenes.includes("RoundDebriefOverlay");
    if (debrief && !inDebrief) debriefs++;
    inDebrief = debrief;
    const now = `${step} ${scenes.join("+")}`;
    same = now === last ? same + 1 : 0;
    last = now;
    expect(same, `the guide leads on from ${now}`).toBeLessThan(15);
    await followTheGuide(page, step, scenes);
  }

  expect(seen).toEqual(STEPS);
  expect(debriefs, "a debrief between each of the three rounds").toBe(2);
  expect(errors).toEqual([]);
}

test("plays all eleven lessons by following the guide", async ({ page }) => {
  test.setTimeout(300_000);
  await playTheTutorial(page);
});

// The same lessons on the two other tables, one of them on a phone held sideways (#1753). Spanish is checked by
// `tutorial-text.test.ts`: this player finds the buttons by their English words.
test("plays all eleven lessons on the Face-off table", async ({ page }) => {
  test.setTimeout(300_000);
  await keepLayoutIn(page, "face-off");
  await playTheTutorial(page);
});

test.describe("on a phone held sideways", () => {
  test.use({ viewport: { width: 860, height: 360 } });
  test("plays all eleven lessons on the Playmat table", async ({ page }) => {
    test.setTimeout(300_000);
    await keepLayoutIn(page, "playmat");
    await playTheTutorial(page);
  });
});
