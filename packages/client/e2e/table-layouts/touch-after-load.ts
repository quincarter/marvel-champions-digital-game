import { expect, type CDPSession, type Page } from "@playwright/test";
import { focusRect, settle, waitFor } from "../helpers.js";
import { declineMulligans, gameFacts, openApp, startGame } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";

/**
 * A page that opened with no touch and takes it later: a browser's phone view turned on, or a touchscreen plugged in.
 * Phaser looks for touch only as the page loads unless `main.ts` asks for it, and the table then took no tap until the
 * page was refreshed.
 */

type Point = { readonly x: number; readonly y: number };

/**
 * Hides the touch support of the machine the browser runs on while the page loads: a machine that takes touch would
 * otherwise pass this without the fix. Runs in the page.
 */
export function openWithoutTouch(): void {
  Object.defineProperty(navigator, "maxTouchPoints", { value: 0, configurable: true });
  // The browser puts this one back after an init script, so it goes once the page is parsed, before the game's code
  // runs.
  const hide = () => delete (HTMLElement.prototype as { ontouchstart?: unknown }).ontouchstart;
  document.addEventListener("readystatechange", hide, { once: true });
}

/** What a browser's phone view changes on a page already open: its size, its pixel density and touch. */
export async function phoneViewOn(page: Page): Promise<CDPSession> {
  const cdp = await page.context().newCDPSession(page);
  // The page reads the real value again.
  await page.evaluate(() => Reflect.deleteProperty(navigator, "maxTouchPoints"));
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 412,
    height: 924,
    deviceScaleFactor: 2.625,
    mobile: true,
  });
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  await waitFor(
    () => page.evaluate(() => (window.__mcGame!.scale.gameSize.width === 412 ? true : null)),
    "the table laid out for the phone",
  );
  await settle(page);
  expect(await page.evaluate(() => navigator.maxTouchPoints)).toBeGreaterThan(0);
  return cdp;
}

const fingerDown = (cdp: CDPSession, at: Point) =>
  cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...at, id: 1 }] });
const fingerUp = (cdp: CDPSession) => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

export async function touchFocus(page: Page, cdp: CDPSession, key: string): Promise<void> {
  const at = await waitFor(() => focusRect(page, key), `the control "${key}"`);
  await fingerDown(cdp, { x: at.x + at.width / 2, y: at.y + at.height / 2 });
  await fingerUp(cdp);
}

const heroForm = (page: Page) => gameFacts<string>(page, "(state) => state.game.players[0].identity.form");

const layoutDrawn = (page: Page) =>
  page.evaluate(async () => {
    const { tableLayoutInUse } = (await import("/src/table-layouts/index.ts" as string)) as {
      tableLayoutInUse: () => string;
    };
    return tableLayoutInUse();
  });

/**
 * A tap flips the hero and a held hand card shows, on a page that takes touch only once the game is up. `shows` waits
 * for what this table shows while the finger is still down, so it is the hold and not a tap.
 */
export async function takesTouchLate(
  page: Page,
  shows: (held: string) => Promise<void>,
  layout?: string,
): Promise<void> {
  await page.addInitScript(openWithoutTouch);
  if (layout) await keepLayoutIn(page, layout);
  await openApp(page, "unlock=all");
  expect(await page.evaluate(() => window.__mcGame!.device.input.touch)).toBe(false);
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 7 });
  await declineMulligans(page);
  await settle(page);
  if (layout) expect(await layoutDrawn(page)).toBe(layout);

  const cdp = await phoneViewOn(page);
  expect(await heroForm(page)).toBe("alterEgo");
  await touchFocus(page, cdp, "basic:changeForm");
  await expect.poll(() => heroForm(page)).toBe("hero");
  await settle(page);

  const held = await gameFacts<string>(page, "(state) => state.game.players[0].hand[0]");
  const card = await waitFor(() => focusRect(page, `card:${held}`), "the first card in hand");
  await fingerDown(cdp, { x: card.x + 14, y: card.y + card.height / 2 });
  await shows(held);
  await fingerUp(cdp);
}
