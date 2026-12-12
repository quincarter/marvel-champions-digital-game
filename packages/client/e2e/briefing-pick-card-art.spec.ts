import { expect, test, type Page } from "@playwright/test";
import { findText, settle } from "./helpers.js";
import {
  assertNoRawText,
  clickStop,
  installWave6Helpers,
  routeStops,
  screens,
  scrollStopIntoView,
  waitForScene,
} from "./wave6-helpers-a.js";

/**
 * The Briefing's "Your call" shows the cards a pick is about as pictures, and each picture opens the card in Inspect
 * (`view/campaign-briefing-model.ts`'s `sideSchemePickCards` / `cardPickOptionsOf`, drawn by
 * `components/briefing/mc-briefing-card-thumb`). Two boxes: NeXt Evolution's side-scheme pick at issue #1 (six rows, three
 * cards each: the scheme, the environment it earns, the encounter card it brings) and Age of Apocalypse's Desperate
 * Measures offer (a plain pick whose one option is a card). Reading a card never answers the question, the list keeps
 * its scroll position across Inspect, and PICK still records the choice. Runs come from `campaign/dev-fixtures.ts`.
 */

const SCHEMES = [
  "Establish Safehouse",
  "Mission Prep",
  "Assemble the Team",
  "Gear Up",
  "Practice Maneuvers",
  "Prepare Defenses",
];

async function openBriefing(page: Page, seed: string, stop: string): Promise<void> {
  await installWave6Helpers(page);
  await page.goto("/?unlock=all");
  await waitForScene(page, "Title");
  const runId = await page.evaluate(
    async ([fn, at]) => {
      const fixtures = (await import("/src/campaign/dev-fixtures.ts")) as unknown as Record<
        string,
        (service: unknown, stop: string) => Promise<{ id: string }>
      >;
      const service = (window as unknown as { __mcCampaign: { service: unknown } }).__mcCampaign.service;
      return (await fixtures[fn!]!(service, at!)).id;
    },
    [seed, stop],
  );
  await page.evaluate((id) => {
    const game = (window as unknown as { __mcGame: any }).__mcGame;
    for (const scene of game.scene.getScenes(true)) game.scene.stop(scene.sys.settings.key);
    game.scene.start("CampaignBriefing", { runId: id });
  }, runId);
  await waitForScene(page, "CampaignBriefing");
  await settle(page);
}

const stopKeys = async (page: Page): Promise<string[]> =>
  (await routeStops(page, "CampaignBriefing"))?.stops.map((stop) => stop.key) ?? [];

const stopRect = async (page: Page, key: string) =>
  (await routeStops(page, "CampaignBriefing"))?.stops.find((stop) => stop.key === key)?.rect ?? null;

/**
 * How many card scans the Briefing shows: loaded card-art images in the page (the Lit panel, shadow roots included) whose frame
 * takes up room on it. The frame clips its image, so a scan loaded into a frame with no height is a blank space to the player
 * while the image itself still measures full size: the frame is what is measured. The smallest one
 * here is a side-scheme row's portrait, 45 x 64.
 */
const cardScansDrawn = (page: Page): Promise<number> =>
  page.evaluate(() => {
    let count = 0;
    const visit = (node: ParentNode): void => {
      for (const element of Array.from(node.querySelectorAll("*"))) {
        if (
          element instanceof HTMLImageElement &&
          element.complete &&
          element.naturalWidth > 0 &&
          (element.parentElement?.clientWidth ?? 0) >= 40 &&
          (element.parentElement?.clientHeight ?? 0) >= 40 &&
          /\/card-art\/bundles\/cards\//.test(element.src)
        )
          count += 1;
        if (element.shadowRoot) visit(element.shadowRoot);
      }
    };
    const layer = document.getElementById("mc-outlet");
    if (layer) visit(layer);
    return count;
  });

/** Each recommended role-building card: its picture's height over width, and whether the words beside it are taller than a card. */
const recommendedCards = (page: Page): Promise<{ ratio: number; wordsTaller: boolean }[]> =>
  page.evaluate(() => {
    const found: { ratio: number; wordsTaller: boolean }[] = [];
    const visit = (node: ParentNode): void => {
      for (const element of Array.from(node.querySelectorAll("*"))) {
        const root = element.shadowRoot;
        if (root && element.matches("mc-briefing-role-build-option[recommended]")) {
          const picture = root.querySelector("mc-briefing-card-thumb")!.getBoundingClientRect();
          const words = root.querySelector(".rec-text")!.getBoundingClientRect();
          found.push({ ratio: picture.height / picture.width, wordsTaller: words.height > picture.width * 1.42 + 1 });
        }
        if (root) visit(root);
      }
    };
    visit(document);
    return found;
  });

/** The chosen side scheme's three pictures, none covering another (they may take a second line on a narrow panel). */
async function expectChosenPicturesApart(page: Page): Promise<void> {
  const rects = await Promise.all(
    ["scheme", "environment", "encounter"].map(async (part) => (await stopRect(page, `scheme-chosen:${part}`))!),
  );
  for (const [i, a] of rects.entries()) {
    for (const b of rects.slice(i + 1)) {
      const apart = a.x + a.width < b.x || b.x + b.width < a.x || a.y + a.height < b.y || b.y + b.height < a.y;
      expect(apart, `${JSON.stringify(a)} and ${JSON.stringify(b)} do not touch`).toBe(true);
    }
  }
}

/** Answers the Briefing's role picks with the first role until role-building shows its card list. */
async function reachRoleBuilding(page: Page): Promise<void> {
  await expect(async () => {
    const keys = await stopKeys(page);
    if (!keys.some((key) => key.startsWith("rb-take:"))) {
      const answer = keys.find((key) => key === "role-confirm") ?? keys.find((key) => key.startsWith("role:"));
      if (answer) await clickStop(page, answer, "CampaignBriefing");
      await settle(page);
    }
    expect((await stopKeys(page)).some((key) => key.startsWith("rb-take:"))).toBe(true);
  }).toPass({ timeout: 60_000 });
}

async function inspectAndClose(page: Page, key: string, cardName: string): Promise<void> {
  await scrollStopIntoView(page, key, "CampaignBriefing");
  await clickStop(page, key, "CampaignBriefing");
  await expect.poll(async () => (await screens(page)).includes("InspectOverlay"), { message: key }).toBe(true);
  // The press focused the stop, and a focused stop is scrolled fully into view under the footer (`ensureVisible`): that is
  // where it rests, and where it must be again once Inspect has closed.
  const before = await stopRect(page, key);
  await expect.poll(async () => (await findText(page, cardName, "InspectOverlay")).length).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await screens(page)).includes("InspectOverlay")).toBe(false);
  await settle(page);
  expect(await stopRect(page, key), `${key} is where it was before Inspect`).toEqual(before);
}

test("NeXt Evolution issue #1: each side scheme shows its three cards, each opens Inspect, and Pick still picks", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openBriefing(page, "seedNextEvolRun", "fresh");
  await expect.poll(async () => (await findText(page, "YOUR CALL", "CampaignBriefing")).length).toBeGreaterThan(0);

  // Six rows, each with a picture per card and its own Pick.
  const keys = await stopKeys(page);
  for (const name of SCHEMES) {
    for (const part of ["scheme", "environment", "encounter"]) {
      expect(keys, `${name}'s ${part} picture`).toContain(`call-scheme:${name}:${part}`);
    }
    expect(keys, `${name}'s Pick`).toContain(`call-option:${name}`);
  }
  // Exactly one PICK stop per scheme row: no more, no fewer.
  expect(keys.filter((key) => key.startsWith("call-option:"))).toHaveLength(6);
  // Only the rows in view are on screen to read (the Pick buttons of the others are the stops asserted above).
  expect(
    (await findText(page, "PICK", "CampaignBriefing")).filter((t) => t.text.trim() === "PICK").length,
  ).toBeGreaterThan(0);
  // The scans themselves are on the page: 18 pictures once the art has arrived.
  await expect.poll(() => cardScansDrawn(page), { timeout: 30_000 }).toBeGreaterThanOrEqual(18);
  await assertNoRawText(page, "side-scheme picker");
  expect(keys, "Open issue waits on the pick").not.toContain("open");

  // Reading a card opens Inspect and answers nothing; the last row is reached by scrolling and stays put.
  await inspectAndClose(page, "call-scheme:Establish Safehouse:scheme", "ESTABLISH SAFEHOUSE");
  await inspectAndClose(page, "call-scheme:Prepare Defenses:environment", "PREPARED DEFENSES");
  await inspectAndClose(page, "call-scheme:Prepare Defenses:encounter", "UNDER PRESSURE");
  expect(await stopKeys(page), "still asking").toContain("call-option:Prepare Defenses");

  // Pick records the choice: the settled row shows the same three pictures and the issue can be opened.
  await clickStop(page, "call-option:Prepare Defenses", "CampaignBriefing");
  await expect.poll(async () => await stopKeys(page), { timeout: 30_000 }).toContain("open");
  const settled = await stopKeys(page);
  expect(settled.filter((key) => key.startsWith("call-"))).toEqual([]);
  for (const part of ["scheme", "environment", "encounter"]) expect(settled).toContain(`scheme-chosen:${part}`);
  await inspectAndClose(page, "scheme-chosen:environment", "PREPARED DEFENSES");
});

test("NeXt Evolution on a phone: the stacked rows show the same pictures, Pick still picks, and no chosen picture covers another", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 375, height: 667 });
  await openBriefing(page, "seedNextEvolRun", "fresh");
  await expect.poll(async () => (await stopKeys(page)).filter((key) => key.startsWith("call-scheme:")).length).toBe(18);
  await inspectAndClose(page, "call-scheme:Gear Up:encounter", "OVERBURDENED");
  await scrollStopIntoView(page, "call-option:Gear Up", "CampaignBriefing");
  await clickStop(page, "call-option:Gear Up", "CampaignBriefing");
  await expect.poll(async () => await stopKeys(page), { timeout: 30_000 }).toContain("open");
  await expectChosenPicturesApart(page);
  // A tablet held upright puts the chosen row in its narrow side panel, where three pictures do not fit on one line.
  await page.setViewportSize({ width: 768, height: 1024 });
  await settle(page);
  await scrollStopIntoView(page, "scheme-chosen:scheme", "CampaignBriefing");
  await expectChosenPicturesApart(page);
});

test("Age of Apocalypse: a pick whose option is a card shows the card, which opens Inspect, and the button still takes it", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openBriefing(page, "seedAoaRun", "afterIssue3");
  // A call's option stops are keyed by option id: the first card's picture and its button are the first two of each kind.
  const firstOf = async (prefix: string): Promise<string> =>
    (await stopKeys(page)).find((key) => key.startsWith(prefix)) ?? "";
  await expect.poll(async () => await firstOf("call-inspect:")).not.toBe("");
  const inspectKey = await firstOf("call-inspect:");
  const optionKey = await firstOf("call-option:");
  expect((await findText(page, "SEAT 1", "CampaignBriefing")).length).toBeGreaterThan(0);
  await expect.poll(() => cardScansDrawn(page), { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
  await inspectAndClose(page, inspectKey, "DESPERATE MEASURES");
  expect((await findText(page, "SEAT 1", "CampaignBriefing")).length, "reading did not answer").toBeGreaterThan(0);

  // The option's own button answers for seat 1; seat 2 is asked the same thing next.
  await clickStop(page, optionKey, "CampaignBriefing");
  await expect.poll(async () => (await findText(page, "SEAT 2", "CampaignBriefing")).length).toBeGreaterThan(0);
  expect(await firstOf("call-inspect:"), "seat 2 is asked with the card shown").not.toBe("");
});

for (const [where, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["a phone", { width: 375, height: 667 }],
] as const) {
  test(`Mutant Genesis role-building on ${where}: the recommended cards, the grid and the confirm step show their pictures`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize(viewport);
    await openBriefing(page, "seedFreshRun", "mut_gen");
    await reachRoleBuilding(page);
    // The recommended cards and the first rows of the grid, once their scans have arrived.
    await expect.poll(() => cardScansDrawn(page), { timeout: 30_000 }).toBeGreaterThanOrEqual(6);

    // A recommended card keeps a card's shape (1 : 1.42) however tall the words beside it are.
    const recommended = await recommendedCards(page);
    expect(recommended.length).toBeGreaterThan(0);
    for (const { ratio } of recommended) expect(ratio).toBeCloseTo(1.42, 2);
    if (where === "a phone")
      expect(
        recommended.some((card) => card.wordsTaller),
        "some words are taller",
      ).toBe(true);

    // Take swaps the list for the confirm step: the one chosen card, large.
    const take = (await stopKeys(page)).find((key) => key.startsWith("rb-take:"))!;
    await clickStop(page, take, "CampaignBriefing");
    await expect.poll(() => stopKeys(page)).toContain("rb-confirm");
    await expect.poll(() => cardScansDrawn(page), { timeout: 30_000 }).toBe(1);
  });
}
