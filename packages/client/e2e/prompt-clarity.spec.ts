import { expect, test, type Page } from "@playwright/test";
import {
  activeScenes,
  clickHandCard,
  clickText,
  findText,
  focusRect,
  installPageHelpers,
  isPhonePage,
  settle,
  waitFor,
} from "./helpers.js";
import { villainDebugRect } from "./overlay-helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";

/** Issue #1655's prompts on the `prompt-*` dev fixtures (`store/dev-prompt-clarity-game.ts`). */

async function openSheet(page: Page, fixture: string): Promise<string[]> {
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto(`/?screen=board&fixture=${fixture}`);
  await waitFor(
    async () => ((await activeScenes(page)).includes("ChoiceOverlay") ? true : null),
    "the choice sheet",
    120_000,
  );
  await settle(page, { quietMs: 600, maxMs: 6000 });
  return errors;
}

const answeredEvents = (page: Page): Promise<{ type: string; paid?: boolean }[]> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: { state: { commandTrail: { events: { type: string; paid?: boolean }[] }[] } };
      };
    };
    return appSession().store.state.commandTrail.flatMap((entry) => entry.events);
  });

test("damage that pays a cost says so, and the interrupt that would undo it is not picked for you", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = await openSheet(page, "prompt-cost-damage");
  expect(await findText(page, "This damage is a cost.", "ChoiceOverlay")).toHaveLength(1);
  expect(await findText(page, "selected 1", "ChoiceOverlay")).toHaveLength(0);
  await clickText(page, "Decline", { sceneKey: "ChoiceOverlay" });
  const settled = await waitFor(
    async () => (await answeredEvents(page)).find((event) => event.type === "costDamageSettled"),
    "Focused Rage's cost settled",
  );
  expect(settled.paid).toBe(true);
  expect(errors).toEqual([]);
});

for (const [width, height] of [
  [860, 360],
  [740, 360],
  [667, 375],
] as const) {
  test(`a phone on its side (${width}x${height}) says the damage is a cost and lets the option be picked`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height });
    const errors = await openSheet(page, "prompt-cost-damage");
    const [note] = await findText(page, "This damage is a cost.", "ChoiceOverlay");
    const [row] = await findText(page, "prevents all 1", "ChoiceOverlay");
    const [decline] = await findText(page, "Decline", "ChoiceOverlay");
    // Both above the buttons, not behind them; the row may scroll, so it is pressed on the part that shows.
    const buttonsTop = decline!.y - 26;
    expect(note!.y).toBeLessThan(row!.y);
    expect(note!.y).toBeLessThan(buttonsTop - 44);
    await page.mouse.click(row!.x, Math.min(row!.y, buttonsTop - 20));
    await clickText(page, "Confirm", { sceneKey: "ChoiceOverlay" });
    const settled = await waitFor(
      async () => (await answeredEvents(page)).find((event) => event.type === "costDamageSettled"),
      "Focused Rage's cost settled",
    );
    expect(settled.paid).toBe(false);
    expect(errors).toEqual([]);
  });
}

for (const size of [null, [860, 360], [667, 375], [1024, 768]] as const) {
  const at = size ? ` at ${size.join("x")}` : "";
  test(`the villain phase's interrupt window warns that the damage is a cost${at}`, async ({ page }) => {
    test.setTimeout(180_000);
    if (size) await page.setViewportSize({ width: size[0], height: size[1] });
    const errors = trackErrors(page);
    await page.addInitScript(() =>
      localStorage.setItem(
        "mc-settings",
        JSON.stringify({ version: 1, villainAutoAdvance: "off", flipEncounterCards: false, holdEncounterCards: false }),
      ),
    );
    await installPageHelpers(page);
    await page.goto("/?screen=board&fixture=prompt-cost-villain");
    await waitFor(
      async () => ((await activeScenes(page)).includes("VillainPhaseOverlay") ? true : null),
      "the villain phase",
      120_000,
    );
    // Start, then a press past each beat (the edge of the screen holds no control), up to the window.
    await waitFor(
      async () => {
        if ((await findText(page, "This damage is a cost.", "VillainPhaseOverlay")).length > 0) return true;
        const start = await villainDebugRect(page, "startRect");
        if (start) await page.mouse.click(start.x + start.width / 2, start.y + start.height / 2);
        else await page.mouse.click(4, page.viewportSize()!.height * 0.6);
        await settle(page, { quietMs: 200, maxMs: 1500 });
        return null;
      },
      "the interrupt window's warning",
      60_000,
    );
    await settle(page, { quietMs: 600, maxMs: 6000 });
    const [warning] = await findText(page, "This damage is a cost.", "VillainPhaseOverlay");
    // Above the answer it warns about, not behind it.
    const [use] = await findText(page, "Use Energy Barrier", "VillainPhaseOverlay");
    expect(warning!.y + warning!.h / 2).toBeLessThanOrEqual(use!.y - use!.h / 2);
    expect(errors).toEqual([]);
  });
}

test("a dock too low for the interrupt goes full screen for it, and docks again after", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "a low landscape window");
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 800, height: 500 });
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, villainAutoAdvance: "on", flipEncounterCards: false, holdEncounterCards: false }),
    ),
  );
  const shape = (): Promise<string | null> =>
    page.evaluate(
      () =>
        (
          window as unknown as { __mcVillainPhaseDebug?: { presentation?(): string } }
        ).__mcVillainPhaseDebug?.presentation?.() ?? null,
    );
  const inPhase = (text: string) => findText(page, text, "VillainPhaseOverlay");
  await page.goto("/?screen=board&fixture=prompt-cost-villain");
  await waitFor(async () => (await inPhase("This damage is a cost.")).length > 0 || null, "the warning", 120_000);
  // Only the full screen shows the main scheme itself: docked, the table is there to show it.
  expect(await inPhase("MAIN SCHEME")).toHaveLength(1);
  await settle(page, { quietMs: 600, maxMs: 6000 });
  const [resolve] = await inPhase("Let it resolve");
  await page.mouse.click(resolve!.x + resolve!.w / 2, resolve!.y + resolve!.h / 2);
  await waitFor(async () => (await shape()) === "band" || null, "the band, once answered", 20_000);
  expect(errors).toEqual([]);
});

test("a player peeking at the table is brought back to an interrupt that would leave a cost unpaid", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "the villain phase peeks at the table on a phone's tabbed board");
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({
        version: 1,
        // The phase waits for START, so the peek opens before the interrupt however slow the page is.
        villainAutoAdvance: "off",
        flipEncounterCards: false,
        holdEncounterCards: false,
      }),
    ),
  );
  const press = async (name: string): Promise<void> => {
    const rect = await waitFor(() => villainDebugRect(page, name), name, 120_000);
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
  };
  await page.goto("/?screen=board&fixture=prompt-cost-villain");
  await press("peekRect");
  await waitFor(() => villainDebugRect(page, "bannerRect"), "the peek banner", 10_000);
  await press("startRect");
  await waitFor(
    async () => ((await findText(page, "This damage is a cost.", "VillainPhaseOverlay")).length > 0 ? true : null),
    "the warning, out of the peek",
    60_000,
  );
  expect(await villainDebugRect(page, "bannerRect")).toBeNull();
  // Having read it, the player may look at the table again. At once: the press may land in the frame that draws the
  // button, when only the panel's press shield can be hit (`ownsPress`).
  await press("peekRect");
  await waitFor(() => villainDebugRect(page, "bannerRect"), "the peek banner again", 10_000);
  expect(errors).toEqual([]);
});

test("In Harm's Way's pick says how much damage it deals", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await openSheet(page, "prompt-harms-way");
  expect(await findText(page, "Deal 2 damage", "ChoiceOverlay")).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("Mitigated Threat offers the scheme with an icon first", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=prompt-mitigated");
  await waitFor(() => focusRect(page, "basic:endTurn"), "the action bar", 120_000);
  await settle(page, { quietMs: 600, maxMs: 6000 });
  await clickHandCard(page, "61040");
  // A phone opens the card first, with its PLAY button.
  if (isPhonePage(page)) await clickText(page, "PLAY 0");
  await waitFor(
    async () => ((await findText(page, "LEGAL TARGET", "Board")).length > 0 ? true : null),
    "the target picker",
  );
  await settle(page, { quietMs: 600, maxMs: 6000 });
  const [breakin, rhino] = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            game: {
              villains: { instanceId: string }[];
              villainArea: string[];
              instances: Record<string, { cardId: string }>;
            };
          };
        };
      };
    };
    const { game } = appSession().store.state;
    return [game.villainArea.find((id) => game.instances[id]!.cardId === "01107")!, game.villains[0]!.instanceId];
  });
  const first = await waitFor(() => focusRect(page, `card:${breakin}`), "Breakin' & Takin's tile");
  const second = await focusRect(page, `card:${rhino}`);
  // Reading order: Rhino's tile is after it in the row, or in a later row (off screen on a phone).
  if (second) expect(first.y < second.y || (first.y === second.y && first.x < second.x)).toBe(true);
  expect(errors).toEqual([]);
});

test("The Collection opens as a pile, the card added last first, each marked with whose it is", async ({ page }) => {
  test.setTimeout(180_000);
  // The mission card stands over the pile until it is put away.
  await page.addInitScript(() =>
    localStorage.setItem("mc-settings", JSON.stringify({ version: 1, missionCard: false })),
  );
  const errors = await openSheet(page, "museum");
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            legal?: { actions: { kind: string; choice?: { minSelections: number; options: { optionId: string }[] } } };
          };
          resolveChoice(ids: string[]): Promise<void>;
        };
      };
    };
    const { store } = appSession();
    for (let guard = 0; guard < 20 && store.state.legal?.actions.kind === "choice"; guard++) {
      const choice = store.state.legal.actions.choice!;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
    }
  });
  const opened = async (): Promise<boolean> => (await findText(page, "Added last")).length > 0;
  // The first press may only put away Groot and Rocket's team-up picture. On a phone the pile is on the Threat tab.
  const press = async (label: string): Promise<void> => {
    await settle(page, { quietMs: 600, maxMs: 6000 });
    // The pile's own label, not a rule note under the heroes' talk that names The Collection too.
    const found = await findText(page, label, "Board");
    const at = found.filter((match) => match.text.trim() === label).at(-1) ?? found.at(-1);
    if (at) await page.mouse.click(at.x + at.w / 2, at.y + at.h / 2);
  };
  await waitFor(async () => {
    if (await opened()) return true;
    if (isPhonePage(page) && (await findText(page, "THE COLLECTION", "Board")).length === 0) await press("THREAT");
    else await press("THE COLLECTION");
    await settle(page, { quietMs: 600, maxMs: 6000 });
    return opened();
  }, "The Collection's pile");
  const [cannon] = await findText(page, "Particle Cannon", "PileViewOverlay");
  const [shield] = await findText(page, "Vine Shield", "PileViewOverlay");
  expect(cannon!.x).toBeLessThan(shield!.x);
  // The mark is on the first case, and each plaque names its card's owner.
  const between = shield!.x;
  const added = await findText(page, "Added last", "PileViewOverlay");
  expect(added).toHaveLength(1);
  expect(added[0]!.x).toBeLessThan(between);
  const [rockets] = await findText(page, "On loan from Rocket", "PileViewOverlay");
  const [groots] = await findText(page, "On loan from Groot", "PileViewOverlay");
  expect(rockets!.x).toBeLessThan(between);
  expect(groots!.x).toBeGreaterThan(rockets!.x + rockets!.w / 2);

  // The keyboard and a controller reach the pile too.
  if (!isPhonePage(page)) {
    await page.keyboard.press("Escape");
    await waitFor(async () => !(await opened()), "the pile to close");
    const focused = (): Promise<string | null> =>
      page.evaluate(() =>
        (window as unknown as { __mcBoardDebug: { focusedKey(): string | null } }).__mcBoardDebug.focusedKey(),
      );
    for (let step = 0; step < 80 && !(await focused())?.startsWith("scenarioArea:"); step += 1) {
      await page.keyboard.press("Tab");
      await page.waitForTimeout(60);
    }
    expect(await focused()).toMatch(/^scenarioArea:/);
    await page.keyboard.press("Enter");
    await waitFor(opened, "the pile to open from the keyboard");
  }
  expect(errors).toEqual([]);
});
