import { expect, test, type Page } from "@playwright/test";
import { clickText, settle, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * The shared scroll region controller in a real browser: a focus reveal followed at once by the page leaving (before any
 * `scroll` event is delivered, and with the scroller already detached, where a browser reads scrollTop as 0) keeps the place,
 * because the reveal went through the controller and was recorded in its memory the same instant. Run at scale 1 and under a
 * scale (Phaser fits the DOM layer to the canvas), where screen distances are not layout pixels.
 */
async function openTrophies(page: Page): Promise<string> {
  await openApp(page, "screen=trophies&unlock=all", { landing: "TrophyRoom" });
  const stops = (): Promise<string[]> =>
    page.evaluate(() =>
      (window as unknown as { __mcFocusRoutes: Record<string, () => { key: string }[]> }).__mcFocusRoutes
        .TrophyRoom!().map((s) => s.key),
    );
  await waitFor(async () => ((await stops()).includes("sec:wins") ? true : null), "the headings", 30_000);
  await clickText(page, "Expand all", { sceneKey: "TrophyRoom" });
  await waitFor(async () => ((await stops()).some((k) => k.startsWith("row:")) ? true : null), "rows", 10_000);
  await settle(page);
  return (await stops()).filter((k) => k.startsWith("row:")).at(-1)!;
}

async function revealThenRemove(page: Page, key: string, scale: number) {
  return page.evaluate(
    async ({ key, scale }) => {
      const w = window as unknown as { __mcFocusReveal: Record<string, (key: string) => void> };
      const host = document.querySelector("mc-trophy-room-page") as HTMLElement & { renderRoot: ShadowRoot };
      if (scale !== 1) {
        host.style.transformOrigin = "0 0";
        host.style.transform = `scale(${scale})`;
      }
      const list = host.renderRoot.querySelector("mc-trophy-list") as HTMLElement & {
        scroller: HTMLElement;
        renderRoot: ShadowRoot;
      };
      const item = list.renderRoot.querySelector(`[data-stop="${key}"]`) as HTMLElement;
      w.__mcFocusReveal.TrophyRoom!(key);
      const box = list.scroller.getBoundingClientRect();
      const at = item.getBoundingClientRect();
      const visible = at.top >= box.top - 1 && at.bottom <= box.bottom + 1;
      const revealed = list.scroller.scrollTop;
      // Gone in the same task: no scroll event has been delivered, and the detached scroller would now read 0.
      const parent = host.parentNode!;
      host.remove();
      parent.append(host);
      await (host as unknown as { updateComplete: Promise<unknown> }).updateComplete;
      await (list as unknown as { updateComplete: Promise<unknown> }).updateComplete;
      await new Promise((resolve) => requestAnimationFrame(resolve));
      return { revealed, visible, back: list.scroller.scrollTop };
    },
    { key, scale },
  );
}

for (const scale of [1, 0.7]) {
  test(`a focus reveal then an immediate removal keeps the remembered place on return (scale ${scale})`, async ({
    page,
  }) => {
    const key = await openTrophies(page);
    const result = await revealThenRemove(page, key, scale);
    expect(result.revealed, "the reveal scrolled the list").toBeGreaterThan(0);
    expect(result.visible, "the revealed row is fully visible").toBe(true);
    expect(result.back, "the place is remembered on return").toBe(result.revealed);
  });
}
