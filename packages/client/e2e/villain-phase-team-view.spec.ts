import { expect, test, type Page } from "@playwright/test";
import { activeScenes, getBoardDebug, installPageHelpers, pressAt, settle, waitFor } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import type { Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * The other heroes' View during the villain phase (#1237, asked for by FirePenguin17): while the phase replays on the
 * docked table, a decision (threat or damage, who could defend) is the time to read a teammate's hand and play area,
 * so the team rail keeps its View, and the home seat's row carries Back. Played from a three-seat Ultron game
 * (`?screen=board&fixture=drones&seats=3`) whose seats all end their turns. Peril keeping those hands face down is
 * checked on a real Peril decision (`?screen=board&fixture=peril`, `store/dev-peril-game.ts`) and in `dev-peril-game.test.ts`.
 */

const store = <T>(page: Page, read: (s: any) => T): Promise<T> =>
  page.evaluate(async (source) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: unknown } };
    return new Function("s", `return (${source})(s)`)(appSession().store.state);
  }, read.toString()) as Promise<T>;

interface HandShown {
  seat: string;
  hidden: boolean;
  peril: boolean;
  faces: number;
  count: number;
  playArea: number;
}

const handShown = (page: Page): Promise<HandShown | null> =>
  page.evaluate(
    () =>
      (window as unknown as { __mcBoardDebug?: { handShown(): HandShown | null } }).__mcBoardDebug?.handShown() ?? null,
  );

const viewRects = (page: Page): Promise<[string, Rect][]> =>
  page.evaluate(
    () =>
      (
        window as unknown as { __mcBoardDebug?: { seatViewRects(): [string, Rect][] } }
      ).__mcBoardDebug?.seatViewRects() ?? [],
  );

test("the other heroes' View shows a teammate's side while the villain phase replays, and Back returns", async ({
  page,
}, info) => {
  test.skip(info.project.name === "phone", "a phone's villain phase picks seats on its peek banner (seat-peek.spec)");
  test.setTimeout(150_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=drones&seats=3");
  await waitFor(
    async () => ((await store(page, (s) => s.game?.step.kind === "turn" && !s.inFlight)) ? true : null),
    "the first player's turn",
    30_000,
  );
  await waitFor(() => getBoardDebug(page), "the board", 30_000);
  await settle(page, { quietMs: 1000 });

  // Every seat ends its turn, the fewest picks answering anything on the way, until the villain phase opens.
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: any } };
    const s = appSession().store;
    const round = s.state.game.round;
    for (let step = 0; step < 30; step++) {
      const game = s.state.game;
      const actions = s.state.legal?.actions;
      if (!game || game.round > round || game.step.phase === "villain") return;
      if (actions?.kind === "choice") {
        await s.resolveChoice(
          actions.choice.options.slice(0, actions.choice.minSelections).map((o: { optionId: string }) => o.optionId),
        );
      } else if (actions?.kind === "turn") {
        const end = actions.legal.find((entry: { action: { kind: string } }) => entry.action.kind === "endTurn");
        if (!end) return;
        await s.dispatch(end.example);
      } else return;
    }
  });
  await waitFor(
    async () => ((await activeScenes(page)).includes("VillainPhaseOverlay") ? true : null),
    "the villain phase",
    30_000,
  );
  await settle(page, { quietMs: 1000 });

  const home = await store(page, (s) => s.perspectiveId as string);
  const views = await waitFor(
    async () => {
      const rects = await viewRects(page);
      return rects.length === 2 ? rects : null;
    },
    "View on both other heroes' rows during the villain phase",
    15_000,
  );
  const [teammate, rect] = views[0]!;
  await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
  await waitFor(
    async () => ((await store(page, (s) => s.peekSeat)) === teammate ? true : null),
    "the teammate's side",
    10_000,
  );
  expect(
    (await activeScenes(page)).includes("VillainPhaseOverlay"),
    "the villain phase stays open beside the table",
  ).toBe(true);
  // No Peril here: the teammate's hand shows face up.
  const shown = await waitFor(
    async () => {
      const hand = await handShown(page);
      return hand?.seat === teammate ? hand : null;
    },
    "the teammate's hand drawn",
    10_000,
  );
  expect(shown).toMatchObject({ hidden: false, peril: false });
  expect(shown.faces).toBeGreaterThan(0);
  await settle(page, { quietMs: 600 });
  if (SHOT) await page.screenshot({ path: `${SHOT}/villain-phase-team-view-${info.project.name}.png` });

  // The home seat's row now carries Back.
  const back = await waitFor(
    async () => (await viewRects(page)).find(([id]) => id === home)?.[1] ?? null,
    "Back on the home seat's row",
    10_000,
  );
  await pressAt(page, back.x + back.width / 2, back.y + back.height / 2);
  await waitFor(async () => ((await store(page, (s) => s.peekSeat)) === null ? true : null), "back home", 10_000);
  await settle(page, { quietMs: 400 });

  // The keyboard reaches the rail through the villain phase: F + the seat's number views it, Esc comes back.
  const seatIndex: number = await page.evaluate(async (id) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: any } };
    return appSession().store.state.game.players.findIndex((p: { playerId: string }) => p.playerId === id);
  }, teammate);
  await page.keyboard.press(`F${seatIndex + 1}`);
  await waitFor(
    async () => ((await store(page, (s) => s.peekSeat)) === teammate ? true : null),
    "F-key views the teammate",
    10_000,
  );
  await page.keyboard.press("Escape");
  await waitFor(async () => ((await store(page, (s) => s.peekSeat)) === null ? true : null), "Esc back home", 10_000);
  expect((await activeScenes(page)).includes("VillainPhaseOverlay"), "Esc ended the look, not the phase").toBe(true);
  expect(errors).toEqual([]);
});

test("under a real Peril decision the teammate's hand is face down and their play area still shows", async ({
  page,
}, info) => {
  test.skip(info.project.name === "phone", "a phone's villain phase picks seats on its peek banner (seat-peek.spec)");
  test.setTimeout(150_000);
  const errors = trackErrors(page);
  // The single-player setting is off by default (one person plays every seat): this table turns it on.
  await page.addInitScript(() =>
    localStorage.setItem("mc-settings", JSON.stringify({ version: 1, perilHidesHands: true })),
  );
  await installPageHelpers(page);
  // Brotherhood of Badoon, Groot and Rocket: round one's villain phase stops on Blind Side's Peril "Choose one".
  await page.goto("/?screen=board&fixture=peril");
  await waitFor(
    async () => ((await store(page, (s) => s.game?.pendingChoice?.soleDecider === true)) ? true : null),
    "the Peril decision",
    60_000,
  );
  await waitFor(
    async () => ((await activeScenes(page)).includes("VillainPhaseOverlay") ? true : null),
    "the villain phase",
    30_000,
  );
  await settle(page, { quietMs: 1500 });
  const decider = await store(page, (s) => s.game.pendingChoice.playerId as string);
  const teammate = await store(
    page,
    (s) =>
      s.game.players.find((p: { playerId: string }) => p.playerId !== s.game.pendingChoice.playerId).playerId as string,
  );

  // The rail's View when the table shows beside the decision, else PEEK AT TABLE's seat button on the sheet.
  const rail = (await viewRects(page)).find(([id]) => id === teammate)?.[1];
  if (rail) await pressAt(page, rail.x + rail.width / 2, rail.y + rail.height / 2);
  else
    await page.evaluate(async (id) => {
      const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: any } };
      appSession().store.peekAtSeat(id);
    }, teammate);
  const peril = await waitFor(
    async () => {
      const hand = await handShown(page);
      return hand?.seat === teammate ? hand : null;
    },
    "the teammate's side",
    10_000,
  );
  expect(peril, "Peril: the hand is face down, its count still shown").toMatchObject({
    hidden: true,
    peril: true,
    faces: 0,
  });
  expect(peril.count).toBeGreaterThan(0);
  await settle(page, { quietMs: 600 });
  if (SHOT) await page.screenshot({ path: `${SHOT}/villain-phase-peril-${info.project.name}.png` });

  // The setting switched mid-decision takes effect at once, either way (the model is rebuilt, not only redrawn).
  const setPeril = (on: boolean): Promise<void> =>
    page.evaluate(async (value) => {
      const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => any };
      const session = appSession();
      session.settings = { ...session.settings, perilHidesHands: value };
    }, on);
  await setPeril(false);
  await waitFor(
    async () => ((await handShown(page))?.hidden === false ? true : null),
    "the teammate's hand face up with the setting off",
    10_000,
  );
  await setPeril(true);
  await waitFor(
    async () => ((await handShown(page))?.peril === true ? true : null),
    "the teammate's hand face down again with the setting on",
    10_000,
  );

  // The deciding seat's own hand is never hidden.
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: any } };
    appSession().store.endSeatPeek();
  });
  const own = await waitFor(
    async () => {
      const hand = await handShown(page);
      return hand?.seat === decider ? hand : null;
    },
    "the deciding seat's side",
    10_000,
  );
  expect(own).toMatchObject({ hidden: false, peril: false });
  expect(errors).toEqual([]);
});
