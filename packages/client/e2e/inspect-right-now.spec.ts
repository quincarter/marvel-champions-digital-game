import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { SHOT, boardUp } from "./x-men-helpers.js";

/**
 * The card view says what the card can do now (#659): whether it can be played and how to pay, who it can hit and why
 * not the villain, what a Tough status would swallow, the words to know and the cards that matter, with Previous card
 * and Next card. A state edit puts Swinging Web Kick in Spider-Man's hand, Web-Shooter in play, and Hydra Mercenary
 * and a Tough Sandman against him.
 */

const PAGE = '#mc-ui [data-scene="InspectOverlay"] mc-inspect-page';

async function startKick(page: Page): Promise<void> {
  await installWave6Helpers(page);
  await openApp(page);
  await page.evaluate(async () => {
    const load = (path: string): Promise<any> => import(/* @vite-ignore */ path);
    const { appSession, useDevHost } = await load("/src/session.ts");
    const { SessionStore } = await load("/src/store/session-store.ts");
    const { LocalEngineHost } = await load("/src/engine/local-host.ts");
    const { DevStateHost } = await load("/src/engine/dev-state-host.ts");
    const { nextTurn } = await load("/src/store/dev-game-steps.ts");
    const { putInPlay } = await load("/src/store/dev-play-area-full-game.ts");
    const { POOL_DEPS, POOL_CARDS } = await load("/src/content/pool.ts");
    const config = {
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 7,
    };
    const probe = new SessionStore(new LocalEngineHost());
    await probe.start(config);
    await nextTurn(probe);
    const card = (name: string) => POOL_CARDS.find((each: any) => each.name === name);
    let game = putInPlay(probe.state.game, [card("Web-Shooter").id]);
    const seat = game.players[0];
    const [deckId, pile] = Object.entries<any>(game.encounterDecks)[0]!;
    const minions = [card("Hydra Mercenary"), card("Sandman")];
    const ids = pile.deck.slice(0, minions.length);
    const instances = { ...game.instances };
    const kick = POOL_CARDS.find((each: any) => each.id === "01005");
    instances[seat.hand[0]] = { ...instances[seat.hand[0]], cardId: kick.id };
    minions.forEach((minion, i) => {
      instances[ids[i]] = {
        ...instances[ids[i]],
        cardId: minion.id,
        faceup: true,
        engagedWith: seat.playerId,
        statuses: { tough: minion.name === "Sandman", stunned: false, confused: false },
      };
    });
    const shooter = seat.playArea.at(-1);
    instances[shooter] = { ...instances[shooter], exhausted: false, counters: { web: 3 } };
    game = {
      ...game,
      cardPool: { ...game.cardPool, ...Object.fromEntries([kick, ...minions].map((each) => [each.id, each])) },
      encounterDecks: { ...game.encounterDecks, [deckId]: { ...pile, deck: pile.deck.slice(minions.length) } },
      players: [{ ...seat, playArea: [...seat.playArea, ...ids] }],
      instances,
    };
    useDevHost(new DevStateHost(game, POOL_DEPS));
    const store = appSession().store;
    await store.start(config);
    await nextTurn(store);
    await store.dispatch({ type: "changeForm", playerId: seat.playerId });
    const scenes = (window as any).__mcGame.scene;
    for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
    scenes.start("Board");
  });
  await boardUp(page);
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as any;
    const hand = appSession().store.state.game.players[0].hand;
    (window as any).__mcGame.scene.getScene("Board").scene.launch("InspectOverlay", {
      instanceId: hand[0],
      siblings: hand,
    });
  });
  await waitFor(
    async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null),
    "the card view opens",
  );
  await settle(page, { quietMs: 500, maxMs: 4000 });
}

const trail = (page: Page): Promise<number> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as any;
    return appSession().store.state.commandTrail.length as number;
  });

async function expectFacts(page: Page): Promise<void> {
  await expect(page.locator(`${PAGE} mc-inspect-notice`).first()).toContainText(
    "You can play this now. Pay 3 from your hand and your Web-Shooter.",
  );
  const facts = page.locator(`${PAGE} mc-inspect-sections .fact`);
  await expect(facts.filter({ hasText: "Can hit." })).toContainText("Hydra Mercenary, Sandman");
  await expect(facts.filter({ hasText: "Not Rhino." })).toContainText("Hydra Mercenary has Guard");
  await expect(facts.filter({ hasText: "Against Sandman." })).toContainText("8");
  await expect(page.locator(`${PAGE} mc-inspect-chips`).filter({ hasText: "Cards that matter here" })).toContainText(
    "Web-Shooter",
  );
}

test("a desktop reads what the card can do now, and steps to the next card with its button", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "the two panels");
  test.setTimeout(240_000);
  await startKick(page);
  await expectFacts(page);
  if (SHOT) await page.screenshot({ path: `${SHOT}/inspect-right-now-desktop.png` });

  const before = await trail(page);
  const name = page.locator(`${PAGE} mc-inspect-card h2.name`);
  await expect(name).toHaveText("Swinging Web Kick");
  await page.locator(`${PAGE} [data-stop="step:next"]`).click();
  await expect(name).not.toHaveText("Swinging Web Kick");
  await page.locator(`${PAGE} [data-stop="step:previous"]`).click();
  await expect(name).toHaveText("Swinging Web Kick");

  // A card that matters opens on a press.
  await page.locator(`${PAGE} mc-inspect-chips mc-chip`).filter({ hasText: "Sandman" }).click();
  await expect(name).toHaveText("Sandman");
  await page.keyboard.press("Escape");
  await settle(page, { quietMs: 400, maxMs: 2500 });
  await expect(name, "Escape goes back to the card it came from").toHaveText("Swinging Web Kick");
  expect(await trail(page), "reading played nothing").toBe(before);
});

test("a phone shows the same, with Play it on screen and a scroll that presses nothing", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "the sheet");
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 375, height: 667 });
  await startKick(page);
  await expectFacts(page);
  if (SHOT) await page.screenshot({ path: `${SHOT}/inspect-right-now-se.png` });
  for (const stop of ["play", "step:previous", "step:next", "close"])
    await expect(page.locator(`${PAGE} [data-stop="${stop}"]`)).toBeInViewport({ ratio: 0.99 });

  // Scroll the words with a finger and lift over Play it: nothing is played, and the sheet stays.
  const before = await trail(page);
  const play = (await page.locator(`${PAGE} [data-stop="play"]`).boundingBox())!;
  const x = play.x + play.width / 2;
  const cdp = await page.context().newCDPSession(page);
  const from = { x, y: play.y - 260, id: 1 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let i = 1; i <= 10; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: from.y + ((play.y + play.height / 2 - from.y) * i) / 10, id: 1 }],
    });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await settle(page, { quietMs: 500, maxMs: 3000 });
  expect(await trail(page)).toBe(before);
  expect(await activeScenes(page)).toContain("InspectOverlay");
});
