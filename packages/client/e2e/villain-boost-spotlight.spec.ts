import { expect, test, type Page } from "@playwright/test";
import { activeScenes, pressAt, settle, waitFor } from "./helpers.js";
import { villainDebugRect } from "./overlay-helpers.js";
import { installWave6Helpers, trackErrors, visibleTexts } from "./wave6-helpers-a.js";
import { openApp, type Rect } from "./wave6-helpers-b.js";
import { inspectClosed, inspectShows, spotlightInspectShown } from "./spotlight-inspect-helpers.js";
import { SHOT, facts } from "./x-men-helpers.js";

/**
 * Issue #1388: a boost card with only icons slid into the boost row too fast to read. With "Spotlight boost cards" on
 * (the default) each boost card opens in the middle of the screen, says what it adds, and sends its number to the
 * enemy's ATK, and a tap skips ahead. Played from `?screen=villain-boost-spotlight`: Rhino attacks with Shocker (two
 * icons) as his boost card, then Stampede's attack takes Sandman (two icons).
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

const press = async (page: Page, rect: Rect): Promise<void> => {
  await settle(page);
  await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
  await settle(page);
};

const debugIds = (page: Page): Promise<string[]> =>
  page.evaluate(
    () =>
      (
        window as unknown as { __mcVillainPhaseDebug?: { defendOptionIds?: () => string[] } }
      ).__mcVillainPhaseDebug?.defendOptionIds?.() ?? [],
  );

/** Presses whatever moves the phase on (START, a defend's No defense, Flip, Next card) until `until` says it is there. */
async function playUntil(page: Page, label: string, until: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (await until()) return;
    const confirm = await villainDebugRect(page, "confirmRect");
    if (confirm) {
      const [decline] = await debugIds(page);
      const option = await page.evaluate(
        (id) =>
          (
            window as unknown as { __mcVillainPhaseDebug?: { defendOptionRect?: (id: string) => Rect | null } }
          ).__mcVillainPhaseDebug?.defendOptionRect?.(id) ?? null,
        decline!,
      );
      if (option) await press(page, option);
      const again = await villainDebugRect(page, "confirmRect");
      if (again) await press(page, again);
      continue;
    }
    let pressed = false;
    for (const name of ["startRect", "resolveRect", "answerRect", "flipRect", "nextRect"]) {
      const rect = await villainDebugRect(page, name);
      if (rect) {
        await press(page, rect);
        pressed = true;
        break;
      }
    }
    if (!pressed) await page.waitForTimeout(100);
  }
  throw new Error(`timed out waiting for ${label}`);
}

const phaseDebug = <T>(page: Page, name: string): Promise<T | null> =>
  page.evaluate((key) => {
    const hooks = (window as unknown as { __mcVillainPhaseDebug?: Record<string, () => unknown> })
      .__mcVillainPhaseDebug;
    return (hooks?.[key]?.() ?? null) as never;
  }, name);

/** The phase is still up: its debug hooks go with the scene. */
const phaseOpen = (page: Page): Promise<boolean> =>
  page.evaluate(() => (window as unknown as { __mcVillainPhaseDebug?: unknown }).__mcVillainPhaseDebug !== undefined);

const PAD_ID = "Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)";
const BUTTON_A = 0;
const BUTTON_B = 1;

async function installPad(page: Page): Promise<void> {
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
        return [pad];
      },
      configurable: true,
    });
  }, PAD_ID);
}

/** One press and release of a pad button, a few frames each. */
async function tapPad(page: Page, index: number): Promise<void> {
  const set = (down: boolean) =>
    page.evaluate(
      ([i, on]) => {
        const pad = (window as unknown as { __fakePad: { buttons: unknown[] } }).__fakePad;
        pad.buttons[i as number] = { pressed: on, touched: on, value: on ? 1 : 0 };
      },
      [index, down] as const,
    );
  await set(true);
  await page.waitForTimeout(120);
  await set(false);
  await page.waitForTimeout(120);
}

type Mode = "off" | "click" | "auto";

function settingsFor(mode: Mode, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: 1,
    villainAutoAdvance: "off",
    holdEncounterCards: true,
    flipEncounterCards: true,
    boostSpotlight: mode,
    boostSpotlightTime: "2s",
    encounterSpotlight: "off",
    villainBeatSpeed: "slow",
    ...extra,
  };
}

async function open(
  page: Page,
  mode: Mode,
  screen = "villain-boost-spotlight",
  extra: Record<string, unknown> = {},
): Promise<void> {
  await page.addInitScript(
    (settings) => localStorage.setItem("mc-settings", JSON.stringify(settings)),
    settingsFor(mode, extra),
  );
  await installWave6Helpers(page);
  await page.goto(`/?screen=${screen}`);
}

/** What the villain phase draws in text, the spotlight's own lines left out. */
async function panelTexts(page: Page, spot: SpotlightDebug): Promise<string[]> {
  // Its own lines, and the card's name it draws on a blank while the scan has not arrived.
  const own = new Set([
    spot.name,
    spot.amount,
    spot.line,
    "BOOST CARD",
    "Boost card",
    "Tap or click to continue",
    "Tap to continue",
  ]);
  return (await visibleTexts(page))
    .filter((t) => t.scene === "VillainPhaseOverlay" && !own.has(t.text))
    .map((t) => t.text);
}

/** The scenes' order, bottom to top, for the phase and a decision sheet. */
const sceneOrder = (page: Page): Promise<{ phase: number; choice: number | null }> =>
  page.evaluate(() => {
    const scenes = (
      window as unknown as {
        __mcGame: { scene: { getIndex: (key: string) => number; isActive: (key: string) => boolean } };
      }
    ).__mcGame.scene;
    return {
      phase: scenes.getIndex("VillainPhaseOverlay"),
      choice: scenes.isActive("ChoiceOverlay") ? scenes.getIndex("ChoiceOverlay") : null,
    };
  });

const pendingChoiceId = (page: Page): Promise<string | null> =>
  facts(page, (game) => (game?.pendingChoice?.choiceId as string | undefined) ?? null);

test("issue #1388: each boost card opens in the spotlight, says what it adds, and points at the enemy's ATK", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  // Auto at 2s: each spotlight comes and goes on its own.
  await open(page, "auto");

  await playUntil(page, "Shocker's spotlight", async () => (await spotlight(page)) !== null);
  const shocker = (await spotlight(page))!;
  expect(shocker.amount).toBe("2");
  expect(shocker.line).toBe("Boost icons for Rhino's attack");
  expect(shocker.target.kind).toBe("attack");
  // Desktop docks the phase beside the table: the number flies to Rhino's ATK badge, not the whole card.
  if (test.info().project.name.includes("desktop")) {
    expect(shocker.targetRect, "Rhino's ATK badge on the table").not.toBeNull();
    expect(shocker.targetRect!.width).toBeLessThan(80);
  }
  if (SHOT) await page.screenshot({ path: `${SHOT}/villain-boost-spotlight-${test.info().project.name}.png` });

  // It plays out on its own, and the phase carries on.
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "the spotlight ends", 10_000);

  // Stampede's attack: its boost card (Sandman) is an attack too, read off the resolution further on.
  await playUntil(page, "Sandman's spotlight", async () => (await spotlight(page)) !== null);
  const sandman = (await spotlight(page))!;
  expect(sandman.card).not.toBe(shocker.card);
  expect(sandman.line).toBe("Boost icons for Rhino's attack");

  // A tap skips it at once.
  const viewport = page.viewportSize()!;
  await pressAt(page, viewport.width / 2, viewport.height / 2, { verify: false });
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "the tap ends the spotlight", 2_000);
  expect(errors).toEqual([]);
});

test("issue #1388: Click to continue keeps the boost card up until a tap, then sends it on", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await open(page, "click");
  await playUntil(page, "Shocker's spotlight", async () => (await spotlight(page)) !== null);
  // Well past the longest Auto time (5s), it is still up.
  await page.waitForTimeout(6_000);
  expect(await spotlight(page), "still waiting for the player").not.toBeNull();
  const viewport = page.viewportSize()!;
  await pressAt(page, viewport.width / 2, viewport.height / 2, { verify: false });
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "the tap sends it on", 3_000);
  expect(await phaseOpen(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("issue #1388: Escape and Enter skip a held ★ card's spotlight, and only the spotlight", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  // Rhino attacks with Tiger Shark (★ Boost: a tough status) as his boost card; Stampede's attack then takes Melter (★).
  await open(page, "click", "villain-card-attack");
  await playUntil(page, "Tiger Shark's spotlight", async () => (await spotlight(page)) !== null);
  const shark = (await spotlight(page))!.card;
  // The panel under it (and its debug hooks, published with it) is still a beat behind: Tiger Shark is not shown there, held or otherwise, until it has played.
  expect(await phaseDebug<string>(page, "heldBoostId")).toBeNull();

  // Esc skips the spotlight, not the phase, and leaves the cursor on the held card.
  await page.keyboard.press("Escape");
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "Escape ends the spotlight", 2_000);
  expect(await phaseOpen(page), "the phase is still up").toBe(true);
  expect(await phaseDebug<string>(page, "heldBoostId"), "still held on Tiger Shark").toBe(shark);
  // With the spotlight gone the keys reach the panel again: Enter is the hold's Continue.
  await settle(page);
  await page.keyboard.press("Enter");
  await waitFor(
    async () => ((await phaseDebug<string>(page, "heldBoostId")) !== shark ? true : null),
    "Enter continues past the held card once the spotlight is gone",
    10_000,
  );

  await playUntil(page, "Melter's spotlight", async () => (await spotlight(page)) !== null);
  const melter = (await spotlight(page))!.card;
  // Enter while it plays skips the spotlight only: the hold's Continue underneath is not pressed.
  await page.keyboard.press("Enter");
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "Enter ends the spotlight", 2_000);
  expect(await phaseDebug<string>(page, "heldBoostId"), "still held on Melter").toBe(melter);
  expect(errors).toEqual([]);
});

test("issue #1388: a controller's B and A skip the spotlight, not the phase", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await installPad(page);
  await open(page, "click");
  await playUntil(page, "Shocker's spotlight", async () => (await spotlight(page)) !== null);
  await tapPad(page, BUTTON_B);
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "B ends the spotlight", 2_000);
  expect(await phaseOpen(page), "B did not hide the phase").toBe(true);

  await playUntil(page, "Sandman's spotlight", async () => (await spotlight(page)) !== null);
  await tapPad(page, BUTTON_A);
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "A ends the spotlight", 2_000);
  expect(await phaseOpen(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("issue #1388: a scheme's boost card names the scheme its threat went on", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await open(page, "click", "villain-boost-spotlight&form=alter-ego");
  await playUntil(page, "Shocker's spotlight", async () => (await spotlight(page)) !== null);
  const shocker = (await spotlight(page))!;
  expect(shocker.target.kind).toBe("scheme");
  expect(shocker.line).toBe("Boost icons for Rhino's scheme, on The Break-In!");
  expect(errors).toEqual([]);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("issue #1388: no boost card is spotlit", async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackErrors(page);
    await open(page, "click");
    let seen = false;
    await playUntil(page, "Stampede in the log", async () => {
      if ((await spotlight(page)) !== null) seen = true;
      const log = (await phaseDebug<string[]>(page, "logTexts")) ?? [];
      return log.some((line) => /stampede/i.test(line));
    });
    expect(seen).toBe(false);
    expect(errors).toEqual([]);
  });
});

test("issue #1388: with Spotlight boost cards off, no boost card is spotlit", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await open(page, "off");
  let seen = false;
  // Through both of Rhino's attacks to the encounter step's end: nothing ever spotlights.
  await playUntil(page, "the phase's last defend", async () => {
    if ((await spotlight(page)) !== null) seen = true;
    const log = await page.evaluate(
      () =>
        (
          window as unknown as { __mcVillainPhaseDebug?: { logTexts?: () => string[] } }
        ).__mcVillainPhaseDebug?.logTexts?.() ?? [],
    );
    return log.some((line) => /stampede/i.test(line));
  });
  expect(seen).toBe(false);
  expect(errors).toEqual([]);
});

test("issue #1388: the panel under the spotlight keeps the flipped card hidden until it has played", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await open(page, "click");
  await playUntil(page, "Shocker's spotlight", async () => (await spotlight(page)) !== null);
  const spot = (await spotlight(page))!;
  // The first frame and mid-turn: nothing in the panel (the boost row, happening now, the log) names the card yet.
  const first = await panelTexts(page, spot);
  if (SHOT) await page.screenshot({ path: `${SHOT}/villain-boost-spotlight-under-${test.info().project.name}.png` });
  await page.waitForTimeout(400);
  const turning = await panelTexts(page, spot);
  for (const texts of [first, turning]) {
    expect(texts.filter((text) => /shocker|BOOST CARD 1/i.test(text))).toEqual([]);
  }
  await page.keyboard.press("Enter");
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "the spotlight ends", 3_000);
  // Then it settles in the panel.
  await waitFor(
    async () =>
      (await visibleTexts(page)).some((t) => t.scene === "VillainPhaseOverlay" && /shocker/i.test(t.text))
        ? true
        : null,
    "Shocker shows in the panel once the spotlight has played",
    5_000,
  );
  expect(errors).toEqual([]);
});

test("issue #1388: with auto-advance on, the phase does not close under the last boost card's spotlight", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await open(page, "click", "villain-boost-spotlight", {
    villainAutoAdvance: "on",
    holdEncounterCards: false,
    flipEncounterCards: false,
  });
  await playUntil(page, "Shocker's spotlight", async () => (await spotlight(page)) !== null);
  await page.keyboard.press("Enter");
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "Shocker's spotlight ends", 3_000);
  // Sandman, on Stampede's attack, is the phase's last boost card: everything after it closes on its own.
  await playUntil(page, "Sandman's spotlight", async () => (await spotlight(page)) !== null);
  await page.waitForTimeout(5_000);
  expect(await phaseOpen(page), "the phase waits for the spotlight").toBe(true);
  expect(await spotlight(page), "still waiting for the player").not.toBeNull();
  await page.keyboard.press("Enter");
  await waitFor(async () => ((await phaseOpen(page)) ? null : true), "the phase closes on its own after it", 30_000);
  expect(errors).toEqual([]);
});

test("issue #1388: a decision opened right after the flip waits under the spotlight, then takes the keys", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  // Rhino's attack with its boost card, then Backflip's window on the damage: a decision the flip comes right before.
  await page.addInitScript(
    (settings) => localStorage.setItem("mc-settings", JSON.stringify(settings)),
    settingsFor("click", { villainAutoAdvance: "on", holdEncounterCards: false, flipEncounterCards: false }),
  );
  await installWave6Helpers(page);
  await page.goto("/?screen=villain-damage-interrupt");
  const deadline = Date.now() + 60_000;
  while ((await spotlight(page)) === null) {
    if (Date.now() > deadline) throw new Error("no spotlight on Rhino's boost card");
    const start = await villainDebugRect(page, "startRect");
    if (start) await press(page, start);
    else await page.waitForTimeout(100);
  }
  const opened = await pendingChoiceId(page);
  expect(opened, "Backflip's window is open in the game").not.toBeNull();
  // Under the spotlight the window cannot be answered: the phase is on top of any sheet and draws no resolve button.
  const order = await sceneOrder(page);
  if (order.choice !== null) expect(order.phase).toBeGreaterThan(order.choice);
  expect(await villainDebugRect(page, "resolveRect")).toBeNull();
  await page.keyboard.press("Enter");
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "Enter ends the spotlight", 3_000);
  // Enter sent the spotlight on and answered nothing.
  expect(await pendingChoiceId(page)).toBe(opened);
  // The window comes up: inline in the phase, or its sheet on top.
  await waitFor(
    async () => {
      if (await villainDebugRect(page, "resolveRect")) return true;
      const now = await sceneOrder(page);
      return now.choice !== null && now.choice > now.phase ? true : null;
    },
    "Backflip's window takes the player's input",
    10_000,
  );
  expect(errors).toEqual([]);
});

test("issue #1388: a game lost on the boost card's attack waits for its spotlight before it ends", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await page.addInitScript(
    (settings) => localStorage.setItem("mc-settings", JSON.stringify(settings)),
    settingsFor("click", { villainAutoAdvance: "on" }),
  );
  await installWave6Helpers(page);
  await openApp(page);
  // The spotlight game, with Spider-Man on 1 hit point: Rhino's attack with Shocker undefended ends it.
  await page.evaluate(async () => {
    const session = (await import("/src/session.ts")) as any;
    const { DevStateHost } = (await import("/src/engine/dev-state-host.ts")) as any;
    const { POOL_DEPS } = (await import("/src/content/pool.ts")) as any;
    const dev = (await import("/src/store/dev-card-attack-game.ts")) as any;
    const config = dev.BOOST_SPOTLIGHT_DEV_CONFIG;
    const { store } = session.appSession();
    await dev.startCardAttackDevGame(store, config, true);
    const game = store.state.game;
    const hero = game.players[0].identity.instanceId;
    const staged = { ...game, instances: { ...game.instances, [hero]: { ...game.instances[hero], damage: 9 } } };
    session.useDevHost(new DevStateHost(staged, POOL_DEPS));
    await session.appSession().store.start(config);
    const scenes = (window as any).__mcGame.scene;
    for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
    scenes.start("Board");
  });
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "Board is up", 20_000);
  await settle(page);
  // End the turn through the store (the hand-size discard too); the phase's own decisions are the player's, below.
  await page.evaluate(async () => {
    const { store } = ((await import("/src/session.ts")) as any).appSession();
    const end = store.state.legal?.actions.legal?.find((e: any) => e.action.kind === "endTurn");
    await store.dispatch(end.example);
    for (let guard = 0; guard < 5 && store.state.legal?.actions.kind === "choice"; guard++) {
      if (store.state.game?.step.phase === "villain") break;
      const choice = store.state.legal.actions.choice;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId));
    }
  });
  // No defense: Rhino's attack with Shocker ends the game.
  await playUntil(page, "Shocker's spotlight", async () => (await spotlight(page)) !== null);
  expect(await facts(page, (game) => game?.outcome?.result ?? null), "the game is lost").toBe("loss");
  await page.waitForTimeout(4_000);
  expect(await spotlight(page), "the spotlight waits for the player").not.toBeNull();
  expect(await phaseOpen(page), "the phase is still up").toBe(true);
  expect(await activeScenes(page)).not.toContain("GameOver");
  await page.keyboard.press("Enter");
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "Enter ends the spotlight", 3_000);
  await waitFor(
    async () => ((await activeScenes(page)).includes("GameOver") ? true : null),
    "the game over screen after the spotlight",
    60_000,
  );
  expect(errors).toEqual([]);
});

test("issue #1549: the boost card's Inspect button opens its sheet, and Auto waits until the sheet closes", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  // Auto at 5s: the button shows from the turn until Auto would send the card on, long enough to press it reliably.
  await open(page, "auto", "villain-boost-spotlight", { boostSpotlightTime: "5s" });
  await playUntil(page, "Shocker's spotlight", async () => (await spotlight(page)) !== null);
  const shocker = (await spotlight(page))!;
  const button = await spotlightInspectShown(page, "__mcBoostSpotlightDebug");
  if (SHOT) await page.screenshot({ path: `${SHOT}/spotlight-inspect-boost-${test.info().project.name}.png` });
  await press(page, button);
  await inspectShows(page, "Shocker");
  // Well past the 5s Auto time, it is still up under the sheet.
  await page.waitForTimeout(6000);
  expect((await spotlight(page))?.card, "Auto stopped while inspecting").toBe(shocker.card);
  await page.keyboard.press("Escape");
  await inspectClosed(page);
  await page.waitForTimeout(1000);
  expect((await spotlight(page))?.card, "still waiting for the player").toBe(shocker.card);
  expect(await phaseOpen(page)).toBe(true);
  await page.keyboard.press("Enter");
  await waitFor(async () => ((await spotlight(page)) === null ? true : null), "Enter sends it on", 3_000);
  expect(errors).toEqual([]);
});
