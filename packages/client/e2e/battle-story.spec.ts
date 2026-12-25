import { expect, test, type Page } from "@playwright/test";
import { activeScenes, installPageHelpers, pressAt, settle, trackPageErrors, waitFor } from "./helpers.js";

/**
 * A campaign battle's story lines on the table (#1681): Escape closes one, a tip held back behind it appears on the
 * next command, and a tap closes the next. On a phone a line is a one-line strip that opens on a tap, not on a
 * swipe that lifts on it. `?screen=campaign-battle&stop=fresh` is Ebony Maw at the start of The Mad Titan's Shadow.
 */

type Rect = { x: number; y: number; width: number; height: number };
type Story = { id: string; shape: "strip" | "bubble"; opened: boolean; rects: Rect[] };
type Debug = { story(): Story | null; tipDisplayed(): string | null };

const story = (page: Page): Promise<Story | null> =>
  page.evaluate(() => (window as unknown as { __mcBoardDebug?: Debug }).__mcBoardDebug?.story() ?? null);
const tip = (page: Page): Promise<string | null> =>
  page.evaluate(() => (window as unknown as { __mcBoardDebug?: Debug }).__mcBoardDebug?.tipDisplayed() ?? null);
const centre = (rect: Rect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });

async function press(page: Page, phone: boolean, rect: Rect): Promise<void> {
  const { x, y } = centre(rect);
  if (phone) await page.touchscreen.tap(x, y);
  else await pressAt(page, x, y);
}

/** A finger that starts below the strip and lifts on it. */
async function swipeOnto(page: Page, rect: Rect): Promise<void> {
  const to = centre(rect);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: to.x, y: to.y + 200, id: 1 }] });
  for (let i = 1; i <= 10; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: to.x, y: to.y + 200 - i * 20, id: 1 }],
    });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

const withStore = <T>(page: Page, body: string): Promise<T> =>
  page.evaluate(async (source) => {
    const { appSession } = await import("/src/session.ts");
    return await new Function("store", `return (async () => {${source}})()`)(appSession().store);
  }, body) as Promise<T>;

/** Answers whatever is asked with its fewest picks: the setup's order of players, the mulligans, a defender. */
const settleChoices = (page: Page): Promise<void> =>
  withStore(
    page,
    `for (let i = 0; i < 20; i++) { const l = store.state.legal?.actions; if (l?.kind !== "choice") return; await store.resolveChoice(l.choice.options.slice(0, l.choice.minSelections).map((o) => o.optionId)); }`,
  );

/** One real command: flip to hero, else thwart Secure the Landing Pad (21180a), else end the turn. */
const play = async (page: Page): Promise<void> => {
  await settleChoices(page);
  await withStore(
    page,
    `const { game, legal } = store.state; const actions = legal.actions.kind === "turn" ? legal.actions.legal : [];
     const me = game.players.find((p) => p.playerId === store.state.perspectiveId);
     const side = Object.values(game.instances).find((i) => i.cardId === "21180a")?.instanceId;
     const thwart = actions.find((a) => a.action.kind === "basicThwart");
     const flip = actions.find((a) => a.action.kind === "changeForm");
     const command = flip && me.identity.form !== "hero" ? flip.example
       : thwart && side ? { ...thwart.example, schemeInstanceId: side }
       : actions.find((a) => a.action.kind === "endTurn")?.example;
     if (!command) throw new Error("nothing legal to play: " + legal.actions.kind);
     await store.dispatch(command);
     if (store.state.error) throw new Error(JSON.stringify(store.state.error));`,
  );
  await settleChoices(page);
};

test("a battle line is closed by a tap or Escape, and a tip held behind one follows", async ({ page }, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const errors = trackPageErrors(page);
  await installPageHelpers(page);
  await page.addInitScript(() =>
    window.localStorage.setItem(
      "mc-guide",
      JSON.stringify({
        version: 1,
        level: "full",
        chooserSeen: true,
        tutorial: { lessonsDone: [], finished: false, skipped: false },
        aspectLessonsDone: [],
        silencedWarnings: [],
        seenTips: [],
      }),
    ),
  );
  await page.goto("/?screen=campaign-battle&stop=fresh");
  await page.waitForFunction(() => !!(window as unknown as { __mcBoardDebug?: unknown }).__mcBoardDebug, undefined, {
    timeout: 60_000,
  });
  await settleChoices(page);

  const opening = await waitFor(() => story(page), "the opening line", 60_000);
  expect(opening.id).toBe("maw-opening");
  expect(opening.shape).toBe(phone ? "strip" : "bubble");

  // A command played under the line raises a tip, which waits.
  await play(page);
  await waitFor(async () => (await story(page))?.id === "maw-opening", "the opening line still up");
  expect(await tip(page), "no tip while the story has something to say").toBeNull();
  await page.keyboard.press("Escape");
  await waitFor(async () => (await story(page)) === null, "Escape closes the line");
  await play(page);
  await waitFor(() => tip(page), "the held tip appears", 30_000);

  // Play on until the landing pad is clear: the battle's next line.
  for (let i = 0; i < 40; i++) {
    const cleared = await withStore<boolean>(
      page,
      `return !Object.values(store.state.game.instances).some((i) => i.cardId === "21180a" && (i.threat ?? 0) > 0) || store.state.lastEvents.some((e) => e.type === "schemeDefeated");`,
    );
    if (cleared) break;
    await play(page);
  }
  const next = await waitFor(
    async () => {
      const shown = await story(page);
      if (!shown && (await activeScenes(page)).includes("VillainPhaseOverlay")) await page.keyboard.press("Escape");
      return shown;
    },
    "the landing pad line",
    60_000,
  );
  expect(next.id).toBe("maw-cosmo");

  let shown = next;
  if (phone) {
    await swipeOnto(page, next.rects[0]!);
    await settle(page);
    expect((await story(page))?.opened, "a swipe that lifts on the strip opens nothing").toBe(false);
    await press(page, phone, next.rects[0]!);
    shown = await waitFor(async () => ((await story(page))?.opened ? story(page) : null), "the line opens");
    expect(shown.shape).toBe("bubble");
  }
  await press(page, phone, shown.rects[0]!);
  await waitFor(async () => (await story(page)) === null, "a tap closes the line");
  expect(errors).toEqual([]);
});
