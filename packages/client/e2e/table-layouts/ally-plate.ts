import { expect, type Page } from "@playwright/test";
import { activeScenes, findText, focusRect, settle, trackPageErrors, waitFor } from "../helpers.js";
import { gameFacts, openApp } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";

/**
 * The ally's name over the basic powers opens that ally's card (#1827). A swipe from a hand card that lifts over the
 * name must not open it; a tap there does, which shows the swipe ended on a live control.
 */
export async function swipeLeavesTheAllyClosed(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  await keepLayoutIn(page, layout);
  await openApp(page, "screen=board&unlock=all&fixture=attackers", { landing: "Board" });
  // The hero attacks, so the block passes to the first ready ally.
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts" as string)) as { appSession(): { store: any } };
    const { store } = appSession();
    const hero = store.state.game.players[0].identity.instanceId;
    const attack = store.state.legal.actions.legal.find(
      (entry: any) => entry.action.kind === "basicAttack" && entry.action.instanceId === hero,
    );
    await store.dispatch(attack.example);
  });
  const plate = await waitFor(
    async () => (await findText(page, "ALLY", "Board")).find((match) => match.text === "ALLY") ?? null,
    "the ally's name over the powers",
    30_000,
  );
  await settle(page, { quietMs: 500, maxMs: 4000 });
  const hand = await gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
  const card = await waitFor(() => focusRect(page, `card:${hand[0]!}`), "a card in hand");
  const from = { x: card.x + card.width / 2, y: card.y + card.height / 2 };
  const to = { x: plate.x, y: plate.y };

  const cdp = await page.context().newCDPSession(page);
  const at = (i: number) => ({ x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(0)] });
  for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at(i)] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await settle(page);
  await page.waitForTimeout(600);
  expect(await activeScenes(page)).not.toContain("InspectOverlay");

  await page.touchscreen.tap(to.x, to.y);
  await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null), "the ally's card");
  expect(errors).toEqual([]);
}
