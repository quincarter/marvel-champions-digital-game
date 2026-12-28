/** A team's villain phase on the smallest phones: whoever is about to attack, and what they do it to, stay in sight. */
import { expect, test } from "@playwright/test";
import { activeScenes, focusRect, settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { villainDebugRect } from "../../overlay-helpers.js";
import { clickStop, hasStop } from "../../wave6-helpers-a.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { cast } from "../shared.js";
import { keepLayout } from "./helpers.js";

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`four heroes see every engaged enemy over the villain phase at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    const errors = trackPageErrors(page);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=drones&seats=4", { landing: "Board" });
    await settle(page);
    await page.evaluate(async () => {
      const { appSession } = (await import("/src/session.ts" as string)) as { appSession: () => { store: any } };
      const { store } = appSession();
      const open = () => (window as unknown as { __mcGame: any }).__mcGame.scene.isActive("VillainPhaseOverlay");
      for (let i = 0; i < 14 && !open(); i++) {
        const actions = store.state.legal?.actions;
        if (actions?.kind === "choice") {
          const { choice } = actions;
          await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId));
        } else await store.dispatch({ type: "endTurn", playerId: store.state.game.step.activePlayerId });
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    });
    const panel = await waitFor(
      () =>
        page.evaluate(
          () =>
            (
              window as unknown as { __mcVillainPhaseDebug?: { panelRect?(): Rect | null } }
            ).__mcVillainPhaseDebug?.panelRect?.() ?? null,
        ),
      "the villain phase's panel",
    );
    await settle(page);
    const hand = await waitFor(async () => {
      const rect = await zoneRect(page, "hand");
      return rect && rect.y + rect.height <= panel.y + 1 ? rect : null;
    }, "the hand over the panel");
    const { villain, scheme } = await cast(page);
    const minions = await gameFacts<string[]>(
      page,
      "(s) => Object.values(s.game.instances).filter((one) => one.engagedWith).map((one) => one.instanceId)",
    );
    // A teammate's stand at their own table.
    const here: Rect[] = [];
    for (const id of minions) {
      const card = await focusRect(page, `card:${id}`);
      if (card) here.push(card);
    }
    expect(here).toHaveLength(4);
    for (const card of [(await focusRect(page, `card:${scheme}`))!, ...here]) {
      expect(card.y + card.height).toBeLessThanOrEqual(hand.y + 1);
      expect(card.x + card.width).toBeLessThanOrEqual(size.width + 1);
    }
    expect(await focusRect(page, `card:${villain}`)).not.toBeNull();
    const enemies = (await zoneRect(page, "enemies"))!;
    expect(enemies.y + enemies.height).toBeLessThanOrEqual(hand.y + 1);
    const sort = (await focusRect(page, "handSort"))!;
    expect(sort.y + sort.height, "the hand's Sort is whole").toBeLessThanOrEqual(panel.y);
    expect(errors).toEqual([]);
  });

test("an encounter card's choose one is asked in the panel, with the table in sight over it", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 667 });
  const errors = trackPageErrors(page);
  await keepLayout(page);
  await openApp(page, "screen=villain-decision&unlock=all", { landing: "VillainPhaseOverlay" });
  const offered = () =>
    page.evaluate(
      () =>
        (
          window as unknown as { __mcVillainPhaseDebug?: { chooseOneIds?(): string[] } }
        ).__mcVillainPhaseDebug?.chooseOneIds?.() ?? [],
    );
  const press = (key: string) => clickStop(page, key, "VillainPhaseOverlay");
  // However many cards turn over first, the question is opened from its notice.
  const options = await waitFor(
    async () => {
      const ids = await offered();
      if (ids.length > 0) return ids;
      for (const key of ["start", "flip", "next", "answer"])
        if (await hasStop(page, key, "VillainPhaseOverlay")) await clickStop(page, key, "VillainPhaseOverlay");
      return null;
    },
    "the question in the panel",
    40_000,
  );
  expect(options).toHaveLength(2);
  await settle(page);

  const asked = () => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.choiceId ?? null");
  const question = await asked();
  const panel = await page.evaluate(() =>
    (window as unknown as { __mcVillainPhaseDebug: { panelRect(): Rect } }).__mcVillainPhaseDebug.panelRect(),
  );
  const { villain, hero, scheme } = await cast(page);
  for (const id of [villain, hero, scheme]) {
    const card = (await focusRect(page, `card:${id}`))!;
    expect(card.y + card.height, "the faces and the scheme stay over the panel").toBeLessThanOrEqual(panel.y);
  }

  // The folded controls open over the steps and close again, and the question waits.
  await press("menu");
  await press("log");
  await page.keyboard.press("Escape");
  await waitFor(async () => ((await offered()).length > 0 ? true : null), "the question again");

  await press(`option:${options[1]}`);
  expect(await asked(), "a pick alone answers nothing").toBe(question);
  await press("confirm");
  await waitFor(async () => ((await asked()) === question ? null : true), "the answer sent");
  expect(await activeScenes(page)).toContain("Board");
  expect(errors).toEqual([]);
});

test("All details of an interrupt opens the whole question, and Less goes back to the table", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 667 });
  const errors = trackPageErrors(page);
  await keepLayout(page);
  await openApp(page, "screen=villain-interrupt&unlock=all", { landing: "VillainPhaseOverlay" });
  const shape = () =>
    page.evaluate(() =>
      (
        window as unknown as { __mcVillainPhaseDebug?: { presentation?(): string } }
      ).__mcVillainPhaseDebug?.presentation?.(),
    );
  await waitFor(
    async () => {
      if (await villainDebugRect(page, "resolveRect")) return true;
      if (await hasStop(page, "start", "VillainPhaseOverlay")) await clickStop(page, "start", "VillainPhaseOverlay");
      return null;
    },
    "the interrupt in the panel",
    40_000,
  );
  const asked = () => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.choiceId ?? null");
  const question = await asked();
  expect(await shape()).toBe("band");
  await clickStop(page, "expand", "VillainPhaseOverlay");
  await waitFor(async () => ((await shape()) === "full" ? true : null), "the full screen");
  expect(await hasStop(page, "resolve", "VillainPhaseOverlay"), "it can be answered there too").toBe(true);
  await clickStop(page, "expand", "VillainPhaseOverlay");
  await waitFor(async () => ((await shape()) === "band" ? true : null), "the panel again");
  expect(await asked(), "nothing was answered on the way").toBe(question);
  expect(errors).toEqual([]);
});
