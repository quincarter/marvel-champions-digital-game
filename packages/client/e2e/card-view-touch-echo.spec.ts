import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { SHOT, boardUp, facts } from "./x-men-helpers.js";

/**
 * kitkat's report (iPhone 15 Pro, Safari saved to the home screen): on the card view, a disabled Pay with closed it, Close
 * pressed End turn on the board under it, and Full rules text (now a press on the picture) closed it. After a touch, Safari sends mouse events at the
 * same point and marks nothing on them, so Phaser took them as a second, mouse press on whatever was under the finger
 * once the panel had answered the touch (`platform/touch-echo-guard.ts`).
 *
 * Chromium marks those mouse events and Phaser skips them, so this spec sends Safari's kind: after each real touch tap,
 * a mousemove, mousedown, mouseup and click at the same point, hit-tested as Safari does, carrying no mark. Each button
 * must do only its own job: the disabled Pay with nothing, the picture grow, Close close it and end no turn.
 */

const PAGE = '#mc-ui [data-scene="InspectOverlay"] mc-inspect-page';

/** The centre of the card view's button `stop` (its `data-stop`), once it is drawn. */
const stopAt = (page: Page, stop: string) =>
  waitFor(
    async () => {
      const box = await page.locator(`${PAGE} [data-stop="${stop}"]`).first().boundingBox();
      return box && box.width > 0 ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
    },
    `the card view's ${stop} button`,
    15_000,
  );

/** A real touch tap at a point, then the unmarked mouse events Safari sends after it. */
async function tapWithSafariEcho(page: Page, x: number, y: number): Promise<void> {
  await page.touchscreen.tap(x, y);
  await page.evaluate(
    async ([px, py]) => {
      await new Promise((r) => setTimeout(r, 30));
      let at: Element | null = document.elementFromPoint(px, py);
      while (at?.shadowRoot) {
        const inner = at.shadowRoot.elementFromPoint(px, py);
        if (!inner || inner === at) break;
        at = inner;
      }
      for (const type of ["mousemove", "mousedown", "mouseup", "click"]) {
        at?.dispatchEvent(
          new MouseEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            clientX: px,
            clientY: py,
            button: 0,
            buttons: type === "mousedown" ? 1 : 0,
            detail: type === "click" ? 1 : 0,
            view: window,
          }),
        );
      }
    },
    [x, y] as const,
  );
  await settle(page, { quietMs: 400, maxMs: 2500 });
}

async function startSlingshot(page: Page): Promise<void> {
  await installWave6Helpers(page);
  await openApp(page);
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: unknown } };
    const { SessionStore } = (await import(/* @vite-ignore */ "/src/store/session-store.ts")) as any;
    const { LocalEngineHost } = (await import(/* @vite-ignore */ "/src/engine/local-host.ts")) as any;
    const game = (await import(/* @vite-ignore */ "/src/store/dev-slingshot-game.ts")) as any;
    const store = new SessionStore(new LocalEngineHost());
    (appSession() as { store: unknown }).store = store;
    await game.startSlingshotDevGame(store);
    const scenes = (
      window as unknown as {
        __mcGame: {
          scene: {
            getScenes: (a: boolean) => { sys: { settings: { key: string } } }[];
            stop: (k: string) => void;
            start: (k: string) => void;
          };
        };
      }
    ).__mcGame.scene;
    for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
    scenes.start("Board");
  });
  await boardUp(page);
}

const inspectOpen = async (page: Page): Promise<boolean> => (await activeScenes(page)).includes("InspectOverlay");

test("card view buttons on a phone press only themselves, even with Safari's mouse events after the touch", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "a touch on a phone");
  test.setTimeout(240_000);
  await startSlingshot(page);

  const trail = (): Promise<number> =>
    page.evaluate(async () => {
      const { appSession } = (await import("/src/session.ts")) as unknown as {
        appSession: () => { store: { state: { commandTrail: unknown[] } } };
      };
      return appSession().store.state.commandTrail.length;
    });
  const energy = await facts(
    page,
    (game) => game.players[0].hand.find((id: string) => game.instances[id].cardId === "50025") as string,
  );
  const commands = await trail();

  // Energy in hand, with no payment open: the card view offers Play it and a disabled Pay with.
  const card = await page.evaluate((id) => (window as any).__mcBoardDebug.focusRect(`card:${id}`), energy);
  await page.touchscreen.tap(card.x + card.width / 2, card.y + card.height / 2);
  await waitFor(async () => ((await inspectOpen(page)) ? true : null), "the card view opens");
  await settle(page, { quietMs: 400, maxMs: 2500 });
  if (SHOT) await page.screenshot({ path: `${SHOT}/card-view-touch-echo-open.png` });

  const pay = await stopAt(page, "pay");
  expect(
    await page.locator(`${PAGE} [data-stop="pay"]`).first().getAttribute("disabled"),
    "Pay with is disabled",
  ).not.toBeNull();
  await tapWithSafariEcho(page, pay.x, pay.y);
  expect(await inspectOpen(page), "a disabled Pay with leaves the card view open").toBe(true);

  const expand = await stopAt(page, "expand");
  await tapWithSafariEcho(page, expand.x, expand.y);
  expect(await inspectOpen(page), "a press on the picture leaves the card view open").toBe(true);
  await expect(page.locator(`${PAGE} mc-inspect-sheet[expanded]`), "and shows it large").toHaveCount(1);
  if (SHOT) await page.screenshot({ path: `${SHOT}/card-view-touch-echo-expanded.png` });

  const close = await stopAt(page, "close");
  await tapWithSafariEcho(page, close.x, close.y);
  await waitFor(async () => ((await inspectOpen(page)) ? null : true), "Close closes the card view");
  await settle(page, { quietMs: 600, maxMs: 3000 });
  expect(await trail(), "nothing was played and no turn ended").toBe(commands);
  if (SHOT) await page.screenshot({ path: `${SHOT}/card-view-touch-echo-closed.png` });
});
