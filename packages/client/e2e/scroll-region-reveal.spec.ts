import { expect, test } from "@playwright/test";
import { clickText, settle, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * The shared scroll region controller in a real browser: a focus reveal followed at once by the page leaving (before any
 * `scroll` event is delivered, and with the scroller already detached, where a browser reads scrollTop as 0) keeps the place,
 * because the reveal went through the controller and was recorded in its memory the same instant.
 */
test("a focus reveal then an immediate removal keeps the remembered place on return", async ({ page }) => {
  await openApp(page, "screen=trophies&unlock=all", { landing: "TrophyRoom" });
  const stops = (): Promise<string[]> =>
    page.evaluate(() =>
      (window as unknown as { __mcFocusRoutes: Record<string, () => { key: string }[]> }).__mcFocusRoutes
        .TrophyRoom!().map((s) => s.key),
    );
  await waitFor(async () => ((await stops()).includes("sec:wins") ? true : null), "the headings", 30_000);
  await clickText(page, "BATTLES WON", { sceneKey: "TrophyRoom" });
  await waitFor(async () => ((await stops()).some((k) => k.startsWith("row:")) ? true : null), "rows", 10_000);
  await settle(page);
  const last = (await stops()).filter((k) => k.startsWith("row:")).at(-1)!;

  const result = await page.evaluate(async (key) => {
    const w = window as unknown as { __mcFocusReveal: Record<string, (key: string) => void> };
    const host = document.querySelector("mc-trophy-room-page") as HTMLElement & { renderRoot: ShadowRoot };
    const list = host.renderRoot.querySelector("mc-trophy-list") as HTMLElement & { scroller: HTMLElement };
    w.__mcFocusReveal.TrophyRoom!(key);
    const revealed = list.scroller.scrollTop;
    // Gone in the same task: no scroll event has been delivered, and the detached scroller would now read 0.
    const parent = host.parentNode!;
    host.remove();
    parent.append(host);
    await (host as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    await (list as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return { revealed, back: list.scroller.scrollTop };
  }, last);
  expect(result.revealed, "the reveal scrolled the list").toBeGreaterThan(0);
  expect(result.back, "the place is remembered on return").toBe(result.revealed);
});
