import { expect, test, type Page } from "@playwright/test";
import { pressHookStop, settle, trackPageErrors, waitFor } from "./helpers.js";
import { hook, openApp } from "./wave6-helpers-b.js";

/**
 * Take your seats: Random seats a random hero in the active seat (#911). It picks from what the roster offers, so a
 * hero the roster marks not seatable (not ready, illegal) or already at another seat is never the pick, and the other
 * seats are left as they were. Runs on the desktop and phone projects; the control's rect comes from `__mcSeatsDebug`, the same
 * one the screen draws, and the press goes through the pointer (a tap on the phone project).
 */

const seats = async (page: Page): Promise<string[]> => (await hook<string[]>(page, "__mcSeatsDebug", "seats")) ?? [];
const activeSeat = async (page: Page): Promise<number> =>
  (await hook<number>(page, "__mcSeatsDebug", "activeSeat")) ?? 0;
/** The just-seated hero's deck: in the detail panel on a wide layout, in the shut team bubble on a narrow one. */
const deckLine = (page: Page) => page.locator("mc-detail-hero .deck, mc-seats-team .deck");

test("rerolling an earlier seat describes that seat's hero, not the last one seated (#1827)", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "the detail panel is beside the seat cards on a wide layout only");
  test.setTimeout(120_000);
  await openApp(page, "screen=seats&players=2", { landing: "Seats" });
  await waitFor(async () => ((await seats(page)).length === 2 ? true : null), "two seats drawn", 30_000);
  await settle(page);
  await pressHookStop(page, "__mcSeatsDebug", "seat:0");
  await waitFor(async () => ((await activeSeat(page)) === 0 ? true : null), "seat 1 picking", 10_000);
  const [first, second] = await seats(page);
  await pressHookStop(page, "__mcSeatsDebug", "hero-random");
  await waitFor(async () => ((await seats(page))[0] !== first ? true : null), "seat 1 rerolled", 15_000);
  expect((await seats(page))[1]).toBe(second);
  // The panel's heading names the seat it describes; it said seat 2 when the last filled seat was taken for the pick.
  await expect(page.getByText(/^seat 1 is set/i)).toBeVisible();
  await expect(page.getByText(/^seat 2 is set/i)).toHaveCount(0);
});

test("Random seats a hero in the active seat and leaves the other seats alone", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await openApp(page, "screen=seats&players=2", { landing: "Seats" });
  await waitFor(async () => ((await seats(page)).length === 2 ? true : null), "two seats drawn", 30_000);
  // Random draws from the roster's decks, which load and are judged after the seats are drawn. On a busy machine the
  // pool worker is still judging them; wait for it, so the unseatable list read below is the whole one.
  await waitFor(
    async () => {
      const decks = (await hook<number>(page, "__mcSeatsDebug", "deckCount")) ?? 0;
      const judging = (await hook<number>(page, "__mcSeatsDebug", "judging")) ?? 1;
      return decks > 0 && judging === 0 ? true : null;
    },
    "the roster's decks judged",
    60_000,
  );
  await settle(page);

  const unseatable = (await hook<string[]>(page, "__mcSeatsDebug", "unseatable")) ?? [];
  const seen = new Set<string>();
  const named: string[] = [];
  // Seating a hero moves the active seat on to the next empty one, as a tile tap does, so each press reads the seat it
  // fills first. The presses fill seats 3 and 4, then reroll seat 4.
  for (let press = 0; press < 6; press++) {
    const active = await activeSeat(page);
    const before = await seats(page);
    const was = before[active];
    await pressHookStop(page, "__mcSeatsDebug", "hero-random");
    await waitFor(async () => ((await seats(page))[active] !== was ? true : null), "a hero seated by Random", 15_000);
    const now = await seats(page);
    expect(now[active]).toBeTruthy();
    expect(now[active]).not.toBe(was);
    // Every other seat is as it was.
    before.forEach((deck, seat) => {
      if (seat !== active) expect(now[seat]).toBe(deck);
    });
    // Whatever the roster marks not seatable (a not-ready pack's hero, an illegal deck) is never the pick.
    expect(unseatable).not.toContain(now[active]);
    // The deck it drew, as the screen names it with the seat cards still folded (#1827).
    const line = deckLine(page);
    if ((await line.count()) > 0) named.push(await line.innerText());
    seen.add(now[active]!);
  }
  // A deck named only after its hero gets no line, but six draws are never all such decks.
  expect(named.filter((name) => name.trim() !== "")).not.toEqual([]);
  // Six presses cannot all land on one hero, whichever random numbers came up.
  expect(seen.size).toBeGreaterThan(1);
  expect(errors).toEqual([]);
});
