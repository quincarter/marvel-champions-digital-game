import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { openApp, type Rect } from "./wave6-helpers-b.js";
import { SHOT, facts } from "./x-men-helpers.js";

/**
 * Issue #1404: a boost card turned faceup outside the villain phase gets the spotlight too. Drax plays "Fight Me,
 * Coward!" (19003: "Ready your hero and draw 1 card. The villain attacks you.") on his own turn against Rhino, whose
 * encounter deck has Shocker (two boost icons) on top: Rhino's attack takes Shocker as its boost card, and the
 * spotlight plays over the table, with the setting the villain phase uses.
 */

// The suite runs with motion off; the spotlight is motion.
test.use({ reducedMotion: "no-preference" });

interface SpotlightDebug {
  readonly card: string;
  readonly name: string;
  readonly amount: string;
  readonly line: string;
  readonly target: { readonly kind: string };
  readonly targetRect: Rect | null;
}

const spotlight = (page: Page): Promise<SpotlightDebug | null> =>
  page.evaluate(
    () => (window as unknown as { __mcBoostSpotlightDebug?: SpotlightDebug | null }).__mcBoostSpotlightDebug ?? null,
  );

const OVERLAY = "TurnBoostSpotlightOverlay";

/**
 * Drax against Rhino on his first turn, "Fight Me, Coward!" in hand and Shocker on top of the encounter deck, with the
 * Board up. `damage` already on Drax, for a game the attack ends.
 */
async function draxTurn(page: Page, mode: "off" | "click" | "auto", damage = 0): Promise<void> {
  await page.addInitScript(
    (boostSpotlight) =>
      localStorage.setItem(
        "mc-settings",
        JSON.stringify({
          version: 1,
          villainAutoAdvance: "on",
          boostSpotlight,
          boostSpotlightTime: "2s",
          encounterSpotlight: "off",
        }),
      ),
    mode,
  );
  await installWave6Helpers(page);
  await openApp(page);
  await page.evaluate(async (hurt) => {
    const session = (await import("/src/session.ts")) as any;
    const { DevStateHost } = (await import("/src/engine/dev-state-host.ts")) as any;
    const { POOL_DEPS } = (await import("/src/content/pool.ts")) as any;
    const { ids } = (await import("/src/store/dev-game-steps.ts")) as any;
    const config = {
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "drax-protection" }],
      seed: 5,
      stack: { players: { 0: ids("19003") }, encounter: ids("01103") },
    };
    const { store } = session.appSession();
    await store.start(config);
    for (let guard = 0; guard < 10 && store.state.legal?.actions.kind === "choice"; guard++) {
      const choice = store.state.legal.actions.choice;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId));
    }
    const flip = store.state.legal?.actions.legal?.find((e: any) => e.action.kind === "changeForm");
    if (flip && store.state.game.players[0].identity.form === "alterEgo") await store.dispatch(flip.example);
    if (hurt > 0) {
      const game = store.state.game;
      const hero = game.players[0].identity.instanceId;
      const staged = { ...game, instances: { ...game.instances, [hero]: { ...game.instances[hero], damage: hurt } } };
      session.useDevHost(new DevStateHost(staged, POOL_DEPS));
      await session.appSession().store.start(config);
    }
    const scenes = (window as any).__mcGame.scene;
    for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
    scenes.start("Board");
  }, damage);
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "Board is up", 20_000);
  await settle(page);
}

/**
 * Plays "Fight Me, Coward!" and declines to defend Rhino's attack, through the store. With `untilFlip`, it stops once
 * the defend answer has turned Shocker over: Drax's own response (place a vengeance counter) is then a decision that
 * opened after the flip, left open.
 */
async function fightMe(page: Page, untilFlip = false): Promise<void> {
  await page.evaluate(async (stopAtFlip) => {
    const { store } = ((await import("/src/session.ts")) as any).appSession();
    const game = store.state.game;
    const play = store.state.legal?.actions.legal?.find(
      (e: any) => e.action.kind === "playCard" && game.instances[e.action.instanceId]?.cardId === "19003",
    );
    if (!play) throw new Error("Fight Me, Coward! is not playable");
    await store.dispatch(play.example);
    for (let guard = 0; guard < 10 && store.state.legal?.actions.kind === "choice"; guard++) {
      const choice = store.state.legal.actions.choice;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId));
      if (stopAtFlip && store.state.lastEvents.some((e: any) => e.type === "boostCardFlipped")) return;
    }
  }, untilFlip);
}

const choiceInput = (page: Page): Promise<{ active: boolean; pointer: boolean; keyboard: boolean }> =>
  page.evaluate(() => {
    const scenes = (window as any).__mcGame.scene;
    const choice = scenes.getScene("ChoiceOverlay");
    return {
      active: scenes.isActive("ChoiceOverlay"),
      pointer: !!choice?.input?.enabled,
      keyboard: !!choice?.input?.keyboard?.enabled,
    };
  });

/** Whether the last command turned a boost card faceup: a test that expects no spotlight still needs the flip. */
const flipped = (page: Page): Promise<boolean> =>
  page.evaluate(async () => {
    const { store } = ((await import("/src/session.ts")) as any).appSession();
    return store.state.lastEvents.some((e: any) => e.type === "boostCardFlipped");
  });

/** Makes this device a seated guest of a room whose villain pacing is `pacing` (`view/seat-context.ts`). */
async function seatGuest(page: Page, pacing: "host" | "each"): Promise<void> {
  await page.evaluate(async (villainPacing) => {
    const seats = (await import("/src/view/seat-context.ts")) as any;
    // A guest holding Drax's seat: the board lets it act for p1, as a real seat game does.
    const seat = {
      id: "seat-1",
      label: "",
      player: "p1",
      mine: true,
      away: false,
      takenOver: false,
      mismatch: false,
      holder: "me",
      holderName: "Me",
      deck: null,
      deckProblem: null,
    };
    seats.setSeatContextSource(() => ({ role: "guest", settings: { villainPacing }, seats: [seat], participants: [] }));
    seats.setSeatGameUp(true);
  }, pacing);
}

test("issue #1404: a boost card turned over on the player's turn gets the spotlight, and waits for a press", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await draxTurn(page, "click");
  await fightMe(page);
  const spot = await waitFor(() => spotlight(page), "Shocker's spotlight over the table", 10_000);
  expect(spot.name).toBe("Shocker");
  expect(spot.amount).toBe("2");
  expect(spot.line).toBe("Boost icons for Rhino's attack");
  expect(spot.target.kind).toBe("attack");
  if (test.info().project.name.includes("desktop")) {
    expect(spot.targetRect, "Rhino's ATK badge on the table").not.toBeNull();
    expect(spot.targetRect!.width).toBeLessThan(80);
  }
  expect(await activeScenes(page)).toContain(OVERLAY);
  if (SHOT) await page.screenshot({ path: `${SHOT}/turn-boost-spotlight-${test.info().project.name}.png` });
  // Click to continue: well past the longest Auto time it is still up.
  await page.waitForTimeout(6_000);
  expect(await spotlight(page)).not.toBeNull();
  await page.keyboard.press("Enter");
  await waitFor(
    async () => (!(await activeScenes(page)).includes(OVERLAY) ? true : null),
    "Enter sends it on and the overlay goes",
    3_000,
  );
  expect(await spotlight(page)).toBeNull();
  expect(errors).toEqual([]);
});

test("issue #1404: on Auto the spotlight over the table goes on its own", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await draxTurn(page, "auto");
  await fightMe(page);
  await waitFor(() => spotlight(page), "Shocker's spotlight over the table", 10_000);
  await waitFor(
    async () => (!(await activeScenes(page)).includes(OVERLAY) ? true : null),
    "the spotlight ends on its own",
    6_000,
  );
  expect(errors).toEqual([]);
});

test("issue #1404: with Spotlight boost cards off, nothing plays over the table", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await draxTurn(page, "off");
  await fightMe(page);
  await page.waitForTimeout(2_000);
  expect(await activeScenes(page)).not.toContain(OVERLAY);
  // Rhino did attack: Drax took the damage.
  expect(await facts(page, (game) => game.instances[game.players[0].identity.instanceId].damage)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("issue #1404: a game the turn's attack ends waits for its boost card's spotlight", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  // Drax (14 hit points) on 1: Rhino's attack with Shocker, undefended, defeats him.
  await draxTurn(page, "click", 13);
  await fightMe(page);
  expect(await facts(page, (game) => game?.outcome?.result ?? null), "the game is lost").toBe("loss");
  await waitFor(() => spotlight(page), "Shocker's spotlight over the table", 10_000);
  await page.waitForTimeout(3_000);
  expect(await activeScenes(page)).not.toContain("GameOver");
  await page.keyboard.press("Enter");
  await waitFor(
    async () => ((await activeScenes(page)).includes("GameOver") ? true : null),
    "Game over once the spotlight has played",
    20_000,
  );
  expect(errors).toEqual([]);
});

test("issue #1404: a decision the attack opened after the flip waits under the spotlight, then takes input", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await draxTurn(page, "click");
  await fightMe(page, true);
  await waitFor(() => spotlight(page), "Shocker's spotlight over the table", 10_000);
  const opened = await facts(page, (game) => (game?.pendingChoice?.choiceId as string | undefined) ?? null);
  expect(opened, "Drax's response is asked").not.toBeNull();
  // The sheet comes up under the spotlight, and is locked for as long as it plays.
  await waitFor(async () => ((await choiceInput(page)).active ? true : null), "the decision sheet is up", 10_000);
  await page.waitForTimeout(1_000);
  // Its pointer is off; its keys and pad are held by its own `binding.blocked` (the Enter below answers nothing).
  expect(await choiceInput(page)).toMatchObject({ active: true, pointer: false });
  await page.keyboard.press("Enter");
  await waitFor(
    async () => (!(await activeScenes(page)).includes(OVERLAY) ? true : null),
    "Enter ends the spotlight",
    3_000,
  );
  // The same press answered nothing, and the sheet now takes input.
  expect(await facts(page, (game) => (game?.pendingChoice?.choiceId as string | undefined) ?? null)).toBe(opened);
  expect(await choiceInput(page)).toEqual({ active: true, pointer: true, keyboard: true });
  expect(errors).toEqual([]);
});

test("issue #1404: holding Enter sends one card on, not the spotlight and the decision after it", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await draxTurn(page, "click");
  await fightMe(page, true);
  await waitFor(() => spotlight(page), "Shocker's spotlight over the table", 10_000);
  const opened = await facts(page, (game) => (game?.pendingChoice?.choiceId as string | undefined) ?? null);
  await page.waitForTimeout(1_000);
  // A held key: the first keydown, then auto-repeats (Playwright sends repeat: true for a key already down).
  await page.keyboard.down("Enter");
  for (let i = 0; i < 6; i++) await page.keyboard.down("Enter");
  // One press: the card is on its way out (the number flies), not cut off by the repeats.
  expect(await activeScenes(page)).toContain(OVERLAY);
  await page.waitForTimeout(1_500);
  for (let i = 0; i < 6; i++) await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await waitFor(
    async () => (!(await activeScenes(page)).includes(OVERLAY) ? true : null),
    "the spotlight ends on its own after the press",
    5_000,
  );
  // The repeats did not reach the decision under it.
  expect(await facts(page, (game) => (game?.pendingChoice?.choiceId as string | undefined) ?? null)).toBe(opened);
  expect(errors).toEqual([]);
});

test("issue #1404: a guest following the host's pacing gets no spotlight of its own; one pacing itself does", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await draxTurn(page, "click");
  await seatGuest(page, "host");
  await fightMe(page, true);
  expect(await flipped(page), "Rhino's attack turned Shocker over").toBe(true);
  await page.waitForTimeout(2_000);
  expect(await activeScenes(page)).not.toContain(OVERLAY);
  // The guest's own decision is not held behind anything.
  await waitFor(async () => ((await choiceInput(page)).active ? true : null), "the decision sheet is up", 10_000);
  expect(await choiceInput(page)).toMatchObject({ pointer: true, keyboard: true });
  expect(errors).toEqual([]);
});

test("issue #1404: a guest in a room where each player paces the villain phase gets the spotlight", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await draxTurn(page, "click");
  await seatGuest(page, "each");
  await fightMe(page, true);
  expect(await flipped(page), "Rhino's attack turned Shocker over").toBe(true);
  await waitFor(() => spotlight(page), "Shocker's spotlight over the table", 10_000);
  expect(errors).toEqual([]);
});

test("issue #1404: the spotlit card opens the card hover popover under a mouse", async ({ page }) => {
  test.skip(!test.info().project.name.includes("desktop"), "the hover popover is a mouse feature");
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await draxTurn(page, "click");
  await fightMe(page);
  await waitFor(() => spotlight(page), "Shocker's spotlight over the table", 10_000);
  await page.waitForTimeout(1_200);
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2, height / 2 - 40);
  await page.mouse.move(width / 2, height / 2 - 30, { steps: 4 });
  const shown = await waitFor(
    () =>
      page.evaluate(
        () =>
          (
            window as unknown as { __mcBoostSpotlightDebug?: { card: string; hover: () => string | null } }
          ).__mcBoostSpotlightDebug?.hover() ?? null,
      ),
    "the hover popover over the spotlit card",
    5_000,
  );
  expect(shown).toBe((await spotlight(page))!.card);
  if (SHOT) await page.screenshot({ path: `${SHOT}/turn-boost-spotlight-hover.png` });
  expect(errors).toEqual([]);
});

const boardInput = (page: Page): Promise<{ pointer: boolean; keyboard: boolean }> =>
  page.evaluate(() => {
    const board = (window as any).__mcGame.scene.getScene("Board");
    return { pointer: !!board.input.enabled, keyboard: !!board.input.keyboard?.enabled };
  });

/** Opens a Team-Up splash over the Board, as the Board does for a pair the first time it is active. */
async function openSplash(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const { TEAM_UP_ART } = (await import("/src/art/team-up-art.ts")) as any;
    const [pair] = [...TEAM_UP_ART.pairs.values()].filter((art: any) => art.splash);
    (window as any).__mcGame.scene.getScene("Board").scene.launch("TeamUpSplashOverlay", {
      label: "Test pair",
      picture: pair.splash,
    });
  });
  await waitFor(
    async () => ((await activeScenes(page)).includes("TeamUpSplashOverlay") ? true : null),
    "the Team-Up splash is up",
    5_000,
  );
}

test("issue #1404: a flip while a Team-Up splash is up waits for it, and the table has its input back after both", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await draxTurn(page, "click");
  await openSplash(page);
  await fightMe(page, true);
  expect(await flipped(page)).toBe(true);
  // One overlay holds the table at a time: the spotlight waits for the splash.
  await page.waitForTimeout(500);
  expect(await activeScenes(page)).not.toContain(OVERLAY);
  await page.keyboard.press("Enter");
  await waitFor(() => spotlight(page), "the spotlight once the splash has gone", 10_000);
  expect(await boardInput(page)).toEqual({ pointer: false, keyboard: false });
  await page.waitForTimeout(800);
  await page.keyboard.press("Enter");
  await waitFor(async () => (!(await activeScenes(page)).includes(OVERLAY) ? true : null), "the spotlight goes", 5_000);
  await waitFor(async () => ((await boardInput(page)).pointer ? true : null), "the table takes input again", 5_000);
  expect(await boardInput(page)).toEqual({ pointer: true, keyboard: true });
  expect(errors).toEqual([]);
});

test("issue #1404: an overlay that locks the table and closes under the spotlight leaves it locked until the spotlight goes", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await draxTurn(page, "click");
  await fightMe(page);
  await waitFor(() => spotlight(page), "Shocker's spotlight over the table", 10_000);
  // Another lock on the table taken and given back while the spotlight plays (a splash forced over it, standing in for
  // any overlay that holds the table): the table stays off for the spotlight, and comes back after it.
  await page.evaluate(async () => {
    const { lockInput, releaseInput } = (await import("/src/scenes/overlay/silenced-input.ts")) as any;
    const board = (window as any).__mcGame.scene.getScene("Board");
    releaseInput([lockInput(board)]);
  });
  await page.waitForTimeout(300);
  expect(await boardInput(page)).toEqual({ pointer: false, keyboard: false });
  await page.keyboard.press("Enter");
  await waitFor(async () => (!(await activeScenes(page)).includes(OVERLAY) ? true : null), "the spotlight goes", 5_000);
  await waitFor(async () => ((await boardInput(page)).pointer ? true : null), "the table takes input again", 5_000);
  expect(await boardInput(page)).toEqual({ pointer: true, keyboard: true });
  expect(errors).toEqual([]);
});

test("issue #1404: a lock taken under the spotlight and still held after it keeps the table off until it goes", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await draxTurn(page, "click");
  await fightMe(page);
  await waitFor(() => spotlight(page), "Shocker's spotlight over the table", 10_000);
  await page.evaluate(async () => {
    const { lockInput } = (await import("/src/scenes/overlay/silenced-input.ts")) as any;
    (window as any).__testLease = lockInput((window as any).__mcGame.scene.getScene("Board"));
  });
  await page.waitForTimeout(800);
  await page.keyboard.press("Enter");
  await waitFor(async () => (!(await activeScenes(page)).includes(OVERLAY) ? true : null), "the spotlight goes", 5_000);
  await page.waitForTimeout(500);
  // The spotlight let go; the other lock still holds the table.
  expect(await boardInput(page)).toEqual({ pointer: false, keyboard: false });
  await page.evaluate(async () => {
    const { releaseInput } = (await import("/src/scenes/overlay/silenced-input.ts")) as any;
    releaseInput([(window as any).__testLease]);
  });
  expect(await boardInput(page)).toEqual({ pointer: true, keyboard: true });
  expect(errors).toEqual([]);
});
