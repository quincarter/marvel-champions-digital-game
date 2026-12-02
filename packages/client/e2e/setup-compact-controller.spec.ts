import { expect, test, type Page } from "@playwright/test";
import { activeScenes, findText, pressHookStop, trackPageErrors, waitFor } from "./helpers.js";
import { hook, openApp } from "./wave6-helpers-b.js";
import { clickStop } from "./wave6-helpers-a.js";

/**
 * The compact setup screens (#1096) with a real keyboard and a real gamepad, on the desktop and phone projects:
 * - Take your seats: the team bubble is one stop. A (or Enter) opens it, choosing a seat shuts it and leaves the focus and
 *   its ring on the bubble, B shuts it without leaving the screen, the fourth hero seated shuts it, and the next directional
 *   press carries on from there. The seat count and the pad rig are the ones the other controller specs use.
 * - Choose a scenario: the Filters toggle is a stop, and clearing the folded box chip leaves focus on the toggle.
 * - The expanded block stays usable on a phone held sideways, long Spanish names never cost the status line, and an
 *   avatar is a hover-only card picture inside the one bubble control.
 */

const PAD_ID = "Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)";
const A = 0;
const B = 1;
const LT = 6;
const DPAD_UP = 12;
const DPAD_DOWN = 13;
const DPAD_RIGHT = 15;
/** A seat card's stop inside the open bubble. */
const SEAT_CARD = /^seat:\d+$/;

/**
 * The shared fake pad. `plugged: false` keeps it out of `getGamepads()` until `plugPad`, so mouse setup on a phone is not
 * tapping the "controller connected" toast that a plugged pad raises.
 */
async function installPad(page: Page, plugged = true): Promise<void> {
  await page.addInitScript((on) => {
    (window as unknown as { __padPlugged: boolean }).__padPlugged = on;
  }, plugged);
  await page.addInitScript((id) => {
    const button = () => ({ pressed: false, touched: false, value: 0 });
    const pad = {
      connected: true,
      id,
      index: 0,
      mapping: "standard",
      timestamp: 0,
      buttons: Array.from({ length: 17 }, button),
      axes: [0, 0, 0, 0],
    };
    (window as unknown as { __fakePad: unknown }).__fakePad = pad;
    Object.defineProperty(navigator, "getGamepads", {
      value: () => {
        pad.timestamp = performance.now();
        return (window as unknown as { __padPlugged: boolean }).__padPlugged ? [pad] : [];
      },
      configurable: true,
    });
  }, PAD_ID);
}

async function plugPad(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as { __padPlugged: boolean }).__padPlugged = true;
    // As a browser does when a pad is plugged in (or first pressed): the pages' pad poll starts on it.
    window.dispatchEvent(new Event("gamepadconnected"));
  });
}

async function setButton(page: Page, index: number, on: boolean): Promise<void> {
  await page.evaluate(
    ([i, down]) => {
      const pad = (window as unknown as { __fakePad: { buttons: unknown[] } }).__fakePad;
      pad.buttons[i as number] = { pressed: down, touched: down, value: down ? 1 : 0 };
    },
    [index, on] as const,
  );
}

/** Holds a button until `done` holds (the pad is read once a frame), releasing and pressing again if the plugin missed it. */
async function press(page: Page, index: number, done?: () => Promise<boolean>): Promise<void> {
  if (!done) {
    await setButton(page, index, true);
    await page.waitForTimeout(400);
    await setButton(page, index, false);
    await page.waitForTimeout(300);
    return;
  }
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await setButton(page, index, true);
    for (let i = 0; i < 10; i += 1) {
      await page.waitForTimeout(100);
      if (await done()) break;
    }
    await setButton(page, index, false);
    await page.waitForTimeout(300);
    if (await done()) return;
  }
}

async function wakePad(page: Page): Promise<void> {
  await press(page, LT);
  await page.waitForTimeout(1000);
}

const focusState = (page: Page, scene: string): Promise<{ focus: string | null; ringShown: boolean }> =>
  page.evaluate(
    (key) =>
      (
        window as unknown as {
          __mcFocusState: Record<string, () => { focus: string | null; ringShown: boolean }>;
        }
      ).__mcFocusState[key]!(),
    scene,
  );
const focusOf = async (page: Page, scene: string): Promise<string | null> => (await focusState(page, scene)).focus;

const routeKeys = (page: Page, scene: string): Promise<string[]> =>
  page.evaluate(
    (key) =>
      (window as unknown as { __mcFocusRoutes: Record<string, () => { key: string }[]> }).__mcFocusRoutes[key]!().map(
        (stop) => stop.key,
      ),
    scene,
  );

/**
 * The D-pad, one press at a time, until focus is on `key`. It walks `direction` first; at the edge of the route (no move,
 * or the screen chrome above Back, where a screen with no focus yet lands on the first press up) it turns round once.
 */
async function padTo(
  page: Page,
  scene: string,
  key: string | RegExp,
  direction: "up" | "down",
  limit = 40,
): Promise<string> {
  const hit = (at: string | null | undefined): boolean =>
    at != null && (typeof key === "string" ? at === key : key.test(at));
  const walked: (string | null)[] = [await focusOf(page, scene)];
  let way = direction;
  let turned = false;
  for (let i = 0; i < limit && !hit(walked.at(-1)); i += 1) {
    // One move per press: released as soon as focus moves, so a held D-pad never repeats past the stop.
    const from = walked.at(-1);
    await press(page, way === "up" ? DPAD_UP : DPAD_DOWN, async () => (await focusOf(page, scene)) !== from);
    const at = await focusOf(page, scene);
    if (at !== from) walked.push(at);
    const edge = at === from || (way === "up" && at?.startsWith("chrome:") === true);
    if (edge) {
      if (turned) break;
      turned = true;
      way = way === "up" ? "down" : "up";
    }
  }
  expect(hit(walked.at(-1)), `the pad reaches ${key} (walked ${walked.join(" > ")})`).toBe(true);
  return walked.at(-1)!;
}

/** D-pad right along a row until focus is on `key`. */
async function padRightTo(page: Page, scene: string, key: string, limit = 6): Promise<void> {
  for (let i = 0; i < limit && (await focusOf(page, scene)) !== key; i += 1) {
    const from = await focusOf(page, scene);
    await press(page, DPAD_RIGHT, async () => (await focusOf(page, scene)) !== from);
    if ((await focusOf(page, scene)) === from) break;
  }
  expect(await focusOf(page, scene), `the pad reaches ${key} along the row`).toBe(key);
}

async function tabTo(page: Page, scene: string, key: string, limit = 40): Promise<void> {
  for (let i = 0; i < limit && (await focusOf(page, scene)) !== key; i += 1) await page.keyboard.press("Tab");
  expect(await focusOf(page, scene), `Tab reaches ${key}`).toBe(key);
}

const hasKey = async (page: Page, scene: string, key: string): Promise<boolean> =>
  (await routeKeys(page, scene)).includes(key);

async function openSeats(page: Page, query = "players=1", options: { pad?: boolean } = {}): Promise<void> {
  if (options.pad) await installPad(page);
  await openApp(page, `screen=seats&${query}&unlock=all`, { landing: "Seats" });
  await waitFor(async () => ((await hasKey(page, "Seats", "team-toggle")) ? true : null), "the bubble", 20_000);
  if (options.pad) await wakePad(page);
}

test.describe("Take your seats with a gamepad", () => {
  test("A opens the bubble, A on a seat shuts it with focus and the ring on the bubble, and the next press continues", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await openSeats(page, "players=1", { pad: true });
    expect(await hasKey(page, "Seats", "seat:0")).toBe(false);
    await padTo(page, "Seats", "team-toggle", "up");
    await press(page, A, () => hasKey(page, "Seats", "seat:0"));
    expect(await hasKey(page, "Seats", "seat:1")).toBe(true);
    expect(await focusOf(page, "Seats"), "opening keeps focus on the bubble").toBe("team-toggle");

    await padTo(page, "Seats", "seat:1", "down");
    await press(page, A, async () => !(await hasKey(page, "Seats", "seat:1")));
    expect(await hasKey(page, "Seats", "seat:0")).toBe(false);
    const after = await focusState(page, "Seats");
    expect(after.focus, "focus moves to the bubble that now holds the seat").toBe("team-toggle");
    expect(after.ringShown, "and its ring is drawn").toBe(true);
    expect((await findText(page, "Seat 2 is picking", "Seats")).length).toBeGreaterThan(0);

    // The next directional press continues from the bubble rather than restarting the route.
    await press(page, DPAD_DOWN, async () => (await focusOf(page, "Seats")) !== "team-toggle");
    const next = await focusOf(page, "Seats");
    expect(next).not.toBeNull();
    expect(next).not.toBe("team-toggle");
    expect(await activeScenes(page)).toContain("Seats");
    expect(errors).toEqual([]);
  });

  test("B on a seat shuts the bubble without leaving the screen, with focus and the ring on it; B again backs out", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openSeats(page, "players=1", { pad: true });
    await padTo(page, "Seats", "team-toggle", "up");
    await press(page, A, () => hasKey(page, "Seats", "seat:0"));
    // The first seat card the D-pad meets under the bubble (the cards sit side by side).
    const seat = await padTo(page, "Seats", SEAT_CARD, "down");
    await press(page, B, async () => !(await hasKey(page, "Seats", seat)));
    const state = await focusState(page, "Seats");
    expect(state.focus).toBe("team-toggle");
    expect(state.ringShown).toBe(true);
    expect(await activeScenes(page)).toContain("Seats");
    await press(page, B, async () => !(await activeScenes(page)).includes("Seats"));
    await waitFor(
      async () => ((await activeScenes(page)).includes("ScenarioSelect") ? true : null),
      "B from the shut bubble backs out",
      15_000,
    );
  });

  test("seating the fourth hero shuts the open bubble, and focus is still on a stop of the new route", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const errors = trackPageErrors(page);
    await openSeats(page, "players=3", { pad: true });
    // Seat 4 (empty) becomes the picking seat: open the bubble, A on its card (which shuts it), and open it again.
    await padTo(page, "Seats", "team-toggle", "up");
    await press(page, A, () => hasKey(page, "Seats", "seat:0"));
    await padTo(page, "Seats", SEAT_CARD, "down");
    await padRightTo(page, "Seats", "seat:3");
    await press(page, A, async () => !(await hasKey(page, "Seats", "seat:3")));
    expect((await findText(page, "Seat 4 is picking", "Seats")).length).toBeGreaterThan(0);
    expect(await focusOf(page, "Seats")).toBe("team-toggle");
    await press(page, A, () => hasKey(page, "Seats", "seat:0"));
    // The fourth pick, by D-pad: a hero nobody has seated (the seeded team is Spider-Man and Captain Marvel twice); a
    // hero with several decks asks which first.
    await padTo(page, "Seats", /^hero:precon:(?!core-spider-man|core-captain-marvel)/, "down", 80);
    await press(
      page,
      A,
      async () =>
        (await findText(page, "Play 4 heroes", "Seats")).length > 0 ||
        (await hook<boolean>(page, "__mcSeatsDebug", "decksOpen")) === true,
    );
    if ((await hook<boolean>(page, "__mcSeatsDebug", "decksOpen")) === true) {
      await padTo(page, "Seats", /^deck:/, "down", 12);
      await press(page, A, async () => (await findText(page, "Play 4 heroes", "Seats")).length > 0);
    }
    await waitFor(
      async () => ((await findText(page, "Play 4 heroes", "Seats")).length > 0 ? true : null),
      "four seats",
      15_000,
    );
    expect(await hasKey(page, "Seats", "seat:0"), "the bubble shut").toBe(false);
    expect(await hasKey(page, "Seats", "team-toggle")).toBe(true);
    const focus = await focusOf(page, "Seats");
    expect(focus === null || (await hasKey(page, "Seats", focus))).toBe(true);
    expect(errors).toEqual([]);
  });
});

test.describe("Take your seats with a keyboard", () => {
  test("Enter on a seat shuts the bubble: focus and the ring on it, and Tab carries on", async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await openSeats(page);
    await tabTo(page, "Seats", "team-toggle");
    await page.keyboard.press("Enter");
    await waitFor(async () => ((await hasKey(page, "Seats", "seat:1")) ? true : null), "the seats", 10_000);
    await tabTo(page, "Seats", "seat:1");
    await page.keyboard.press("Enter");
    await waitFor(async () => ((await hasKey(page, "Seats", "seat:1")) ? null : true), "it shuts", 10_000);
    const state = await focusState(page, "Seats");
    expect(state.focus).toBe("team-toggle");
    expect(state.ringShown).toBe(true);
    await page.keyboard.press("Tab");
    const next = await focusOf(page, "Seats");
    expect(next).not.toBeNull();
    expect(next).not.toBe("team-toggle");
    expect(errors).toEqual([]);
  });

  test("on a narrow layout the details and Clear seat stops are inside the bubble, and B on them shuts it", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openSeats(page, "players=2");
    const narrow = !(await hasKey(page, "Seats", "hero-search-toggle")) ? false : true;
    test.skip(!narrow, "the details strip is the narrow layouts");
    await tabTo(page, "Seats", "team-toggle");
    await page.keyboard.press("Enter");
    await waitFor(
      async () => ((await hasKey(page, "Seats", "seat-details-toggle")) ? true : null),
      "the strip",
      10_000,
    );
    await tabTo(page, "Seats", "seat-details-toggle");
    await page.keyboard.press("Enter");
    await waitFor(async () => ((await hasKey(page, "Seats", "clear-seat")) ? true : null), "Clear seat", 10_000);
    await tabTo(page, "Seats", "clear-seat");
    await page.keyboard.press("Escape");
    await waitFor(async () => ((await hasKey(page, "Seats", "clear-seat")) ? null : true), "B shuts it", 10_000);
    expect(await focusOf(page, "Seats")).toBe("team-toggle");
    expect(await activeScenes(page)).toContain("Seats");
  });
});

test.describe("Choose a scenario: clearing the folded box chip", () => {
  async function chooseAndFold(page: Page): Promise<void> {
    await openApp(page, "screen=scenario-select&unlock=all", { landing: "ScenarioSelect" });
    await waitFor(async () => ((await hasKey(page, "ScenarioSelect", "next")) ? true : null), "the list", 20_000);
    await clickStop(page, "scenario-chip:product:cw", "ScenarioSelect");
    await clickStop(page, "filters-toggle", "ScenarioSelect");
    await waitFor(
      async () => ((await hasKey(page, "ScenarioSelect", "scenario-active-chip")) ? true : null),
      "the chip",
      10_000,
    );
  }
  const cleared = async (page: Page): Promise<boolean> =>
    !(await hasKey(page, "ScenarioSelect", "scenario-active-chip"));

  test("Enter on it clears the filter and focus lands on the Filters toggle, with its ring", async ({ page }) => {
    test.setTimeout(180_000);
    await chooseAndFold(page);
    await tabTo(page, "ScenarioSelect", "scenario-active-chip");
    await page.keyboard.press("Enter");
    await waitFor(async () => ((await cleared(page)) ? true : null), "the filter clears", 10_000);
    expect((await findText(page, "Filters (1)", "ScenarioSelect")).length).toBe(0);
    const state = await focusState(page, "ScenarioSelect");
    expect(state.focus).toBe("filters-toggle");
    expect(state.ringShown).toBe(true);
    await page.keyboard.press("Tab");
    const next = await focusOf(page, "ScenarioSelect");
    expect(next).not.toBeNull();
    expect(next).not.toBe("filters-toggle");
  });

  test("A on it with a gamepad does the same", async ({ page }) => {
    test.setTimeout(180_000);
    await installPad(page, false);
    await chooseAndFold(page);
    await plugPad(page);
    await wakePad(page);
    // The chip sits on the search row, right of Filters: down the route to that row, then right along it.
    await padTo(page, "ScenarioSelect", /^scenario-search/, "up");
    await padRightTo(page, "ScenarioSelect", "scenario-active-chip");
    await press(page, A, () => cleared(page));
    expect(await cleared(page)).toBe(true);
    const state = await focusState(page, "ScenarioSelect");
    expect(state.focus).toBe("filters-toggle");
    expect(state.ringShown).toBe(true);
    await press(page, DPAD_DOWN, async () => (await focusOf(page, "ScenarioSelect")) !== "filters-toggle");
    expect(await focusOf(page, "ScenarioSelect")).not.toBe("filters-toggle");
    expect(await activeScenes(page)).toContain("ScenarioSelect");
  });
});

test.describe("a phone held sideways", () => {
  test.use({ viewport: { width: 860, height: 360 } });

  test("the opened seats, the strip and the filters leave a roster of positive height with the hero, Clear seat and Play reachable", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openApp(page, "screen=seats&players=3&unlock=all", { landing: "Seats" });
    await waitFor(async () => ((await hasKey(page, "Seats", "team-toggle")) ? true : null), "the bubble", 20_000);
    await pressHookStop(page, "__mcSeatsDebug", "team-toggle");
    await waitFor(
      async () => ((await hasKey(page, "Seats", "seat-details-toggle")) ? true : null),
      "the strip",
      10_000,
    );
    await pressHookStop(page, "__mcSeatsDebug", "seat-details-toggle");
    await waitFor(async () => ((await hasKey(page, "Seats", "clear-seat")) ? true : null), "Clear seat", 10_000);

    const roster = page.locator("#mc-outlet [data-scene='Seats'] mc-seats-roster");
    const box = await roster.boundingBox();
    expect(box, "the roster is drawn").not.toBeNull();
    expect(box!.height, "a usable roster height").toBeGreaterThanOrEqual(160);
    // The main column scrolls to what is below; each control can be reached and receives the click (trial: no press).
    const clear = page.locator(
      "#mc-outlet [data-scene='Seats'] mc-seats-page mc-seat-summary [data-stop='clear-seat']",
    );
    await clear.scrollIntoViewIfNeeded();
    await clear.click({ trial: true });
    const tile = page.locator("#mc-outlet [data-scene='Seats'] mc-seats-page mc-hero-tile [data-stop^='hero']").first();
    await tile.scrollIntoViewIfNeeded();
    await tile.click({ trial: true });
    const play = page.locator("#mc-outlet [data-scene='Seats'] mc-seats-page mc-seats-footer .play");
    await play.click({ trial: true });
    const toggle = page.locator(
      "#mc-outlet [data-scene='Seats'] mc-seats-page mc-seats-team [data-stop='team-toggle']",
    );
    await toggle.click({ trial: true });
    // The page itself never scrolls past the screen.
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe("long Spanish names on a small phone", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("the status line stays whole and first, the heroes truncate alone, and the bubble stays inside the screen", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.addInitScript(() => localStorage.setItem("mc-settings", JSON.stringify({ cardLanguage: "es" })));
    await openApp(page, "screen=seats&players=4&unlock=all", { landing: "Seats" });
    await waitFor(async () => ((await hasKey(page, "Seats", "team-toggle")) ? true : null), "the bubble", 20_000);
    const rects = await page.evaluate(() => {
      const team = document
        .querySelector("#mc-outlet [data-scene='Seats'] mc-seats-page")!
        .shadowRoot!.querySelector("mc-seats-team")!.shadowRoot!;
      const box = (selector: string) => {
        const element = team.querySelector<HTMLElement>(selector)!;
        const rect = element.getBoundingClientRect();
        return {
          top: rect.top,
          bottom: rect.bottom,
          left: rect.left,
          right: rect.right,
          clipped: element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1,
          text: element.textContent!.trim(),
        };
      };
      return { bubble: box(".bubble"), status: box(".status"), heroes: box(".heroes"), action: box(".action") };
    });
    expect(rects.status.text, "the active seat's status is drawn").not.toBe("");
    expect(rects.status.clipped, "and not clipped").toBe(false);
    expect(rects.status.top, "first").toBeLessThan(rects.heroes.top);
    expect(rects.status.left).toBeGreaterThanOrEqual(0);
    expect(rects.status.right).toBeLessThanOrEqual(375);
    expect(rects.bubble.right).toBeLessThanOrEqual(376);
    expect(rects.action.right).toBeLessThanOrEqual(rects.bubble.right + 1);
    expect(rects.action.top).toBeGreaterThanOrEqual(rects.bubble.top - 1);
    expect(rects.action.bottom).toBeLessThanOrEqual(rects.bubble.bottom + 1);
  });
});

test.describe("an avatar on the bubble", () => {
  test("hovers the hero card without adding an Inspect, and a tap toggles the bubble exactly once", async ({
    page,
  }, info) => {
    test.skip(info.project.name === "phone", "a mouse feature");
    test.setTimeout(180_000);
    await openSeats(page, "players=2");
    await page.evaluate(() => {
      const w = window as unknown as { __cardEvents: { type: string; detail: unknown }[] };
      w.__cardEvents = [];
      for (const type of ["mc-card-hover", "mc-card-inspect"])
        document.addEventListener(
          type,
          (event) => w.__cardEvents.push({ type, detail: (event as CustomEvent).detail }),
          true,
        );
    });
    const avatar = page.locator("#mc-outlet [data-scene='Seats'] mc-seats-page mc-seats-team mc-seats-avatar").first();
    const expanded = () =>
      page
        .locator("#mc-outlet [data-scene='Seats'] mc-seats-page mc-seats-team [data-stop='team-toggle']")
        .getAttribute("aria-expanded");
    const box = (await avatar.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await waitFor(
      async () =>
        (await page.evaluate(() => (window as unknown as { __cardEvents: { type: string }[] }).__cardEvents)).some(
          (event) => event.type === "mc-card-hover",
        )
          ? true
          : null,
      "the hover",
      5000,
    );
    const events = await page.evaluate(
      () =>
        (window as unknown as { __cardEvents: { type: string; detail: { cardId?: string; face?: unknown } }[] })
          .__cardEvents,
    );
    const hover = events.find((event) => event.type === "mc-card-hover")!;
    expect(hover.detail.cardId, "the seated hero's identity card").toBeTruthy();
    expect(hover.detail.face).toEqual({ kind: "hero" });

    // A right-click raises no Inspect and does not toggle the bubble.
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
    await page.waitForTimeout(400);
    expect(await expanded()).toBe("false");
    expect(
      (await page.evaluate(() => (window as unknown as { __cardEvents: { type: string }[] }).__cardEvents)).some(
        (event) => event.type === "mc-card-inspect",
      ),
    ).toBe(false);

    // A tap on it is a tap on the bubble: once.
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await waitFor(async () => ((await expanded()) === "true" ? true : null), "the bubble opens", 5000);
    await page.waitForTimeout(500);
    expect(await expanded()).toBe("true");
  });
});
