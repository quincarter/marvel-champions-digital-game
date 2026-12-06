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
 * covered by `view/seat-peek.test.ts` and `view/board-model.test.ts`.
 */

const store = <T>(page: Page, read: (s: any) => T): Promise<T> =>
  page.evaluate(async (source) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: unknown } };
    return new Function("s", `return (${source})(s)`)(appSession().store.state);
  }, read.toString()) as Promise<T>;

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
  expect(errors).toEqual([]);
});
