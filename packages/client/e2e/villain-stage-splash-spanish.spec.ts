import { expect, test, type Page } from "@playwright/test";
import { settle, waitFor } from "./helpers.js";
import { installWave6Helpers, screens, trackErrors, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { declineMulligans, openApp } from "./wave6-helpers-b.js";

/**
 * The splash a campaign villain's stage flip opens over the table (`scenes/campaign/beat.ts`) reads in Spanish with
 * the language set to Spanish: its bar, tag, story line and note. On a phone, a swipe across it does not dismiss it.
 */

const SPLASH = "CampaignBeatOverlay";

const splashUp = async (page: Page): Promise<boolean> => (await screens(page)).includes(SPLASH);

/** Issue 1 of The Rise of Red Skull on the table, composed and launched as the campaign does. */
async function startCrossbones(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as any;
    const { service, seed } = (window as any).__mcCampaign;
    await appSession().store.start(service.launchConfig(await seed("issue1Composed")));
    const game = (window as any).__mcGame;
    for (const open of game.scene.getScenes(true)) game.scene.stop(open.sys.settings.key);
    game.scene.start("Board");
  });
  await waitForScene(page, "Board", 40_000);
  await settle(page);
}

/** Brings the villain's hit points to 0, so it flips to its next stage. */
async function flipVillain(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as any;
    const { store } = appSession();
    const { players, villains } = store.state.game;
    const adjustment = { kind: "damage", instanceId: villains[0].instanceId, amount: 99 };
    await store.dispatch({ type: "adjust", playerId: players[0].playerId, adjustment });
  });
}

async function openSplash(page: Page, data: object): Promise<void> {
  await page.evaluate(([key, beat]) => (window as any).__mcGame.scene.run(key, beat), [SPLASH, data] as const);
  await waitFor(() => splashUp(page), "the splash is up", 10_000);
  await page.waitForTimeout(600);
}

const splashText = async (page: Page): Promise<string> =>
  (await visibleTexts(page))
    .filter((text) => text.scene === SPLASH)
    .map((text) => text.text)
    .join("\n")
    .replace(/\s+/g, " ");

test("the villain stage splash reads in Spanish, and only a tap dismisses it", async ({ page }, info) => {
  test.setTimeout(200_000);
  await page.addInitScript(() => localStorage.setItem("mc-settings", '{"cardLanguage":"es"}'));
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await openApp(page);
  await startCrossbones(page);
  await declineMulligans(page, "Rechazar");
  await settle(page);

  await flipVillain(page);
  await waitFor(() => splashUp(page), "the flip opens the splash", 20_000);
  await page.waitForTimeout(600);
  const crossbones = await splashText(page);
  for (const text of [
    "RONDA 1",
    "CALAVERA II",
    "ETAPA II",
    "Se acabó el calentamiento. Ahora dejo de ser amable.",
    "PENETRANTE MIENTRAS ESTÉ ARMADO · TOCA EN CUALQUIER PARTE",
  ])
    expect(crossbones).toContain(text);
  expect(crossbones, "no English left").not.toMatch(/ROUND|STAGE|TAP ANYWHERE|Warm-up/i);

  const { width, height } = page.viewportSize()!;
  if (info.project.name === "phone") {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: string, y?: number): Promise<unknown> =>
      cdp.send("Input.dispatchTouchEvent", {
        type: type as "touchStart",
        touchPoints: y === undefined ? [] : [{ x: width / 2, y, id: 1 }],
      });
    await touch("touchStart", height * 0.8);
    for (let step = 1; step <= 8; step += 1) await touch("touchMove", height * (0.8 - step * 0.05));
    await touch("touchEnd");
    await page.waitForTimeout(600);
    expect(await splashUp(page), "a swipe leaves the splash up").toBe(true);
    await page.touchscreen.tap(width / 2, height / 2);
  } else await page.mouse.click(width / 2, height / 2);
  await waitFor(async () => !(await splashUp(page)), "a tap dismisses it", 10_000);

  // A box told over comic pages credits the page its panel comes from.
  await openSplash(page, {
    campaignId: "gmw",
    nodeId: "brotherhood-of-badoon",
    stage: 2,
    round: 4,
    villainName: "Drang",
    scenarioId: "brotherhood-of-badoon",
  });
  expect(await splashText(page)).toContain("VIÑETA DE LA PÁGINA 1 · TOCA EN CUALQUIER PARTE");

  // Nothing covers anything else or leaves the screen, with the longest note (Mysterio's) and a story line that fills
  // the bubble (Crossbones's), and the keyboard's hint up: at this size, on a narrow tablet, in a short laptop window
  // and on a phone held sideways.
  await page.evaluate((key) => (window as any).__mcGame.scene.stop(key), SPLASH);
  const sizes: { width: number; height: number; hints?: number }[] = [
    { width, height },
    { width: 768, height: 1024 },
    { width: 768, height: 1024, hints: 200 },
    { width: 1366, height: 650 },
    { width: 852, height: 393 },
    { width: 860, height: 360 },
  ];
  const beats = [
    { campaignId: "sm", nodeId: "mysterio", villainName: "Mysterio", line: "Mysterio nunca" },
    { campaignId: "trors", nodeId: "crossbones", villainName: "Crossbones", line: "Se acabó" },
  ];
  /** The room each text takes: the story line's reaches the outside of its bubble and the bubble's shadow. */
  const boxOf = (text: { text: string; x: number; y: number; w: number; h: number }, line: string) => {
    const bubble = text.text.startsWith(line) ? { left: 16, top: 12, right: 21, bottom: 17 } : null;
    return {
      text: text.text,
      left: text.x - text.w / 2 - (bubble?.left ?? 0),
      right: text.x + text.w / 2 + (bubble?.right ?? 0),
      top: text.y - text.h / 2 - (bubble?.top ?? 0),
      bottom: text.y + text.h / 2 + (bubble?.bottom ?? 0),
    };
  };
  for (const size of info.project.name === "phone" ? sizes.slice(0, 1) : sizes) {
    const { width: w, height: h, hints = 130 } = size;
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(async (glyphSize) => {
      const { appSession } = (await import("/src/session.ts")) as any;
      Object.assign(appSession().settings, { glyphSize });
    }, hints);
    await settle(page);
    for (const { line, ...beat } of beats) {
      await openSplash(page, { ...beat, stage: 2, round: 4, scenarioId: beat.nodeId });
      await page.keyboard.press("Shift");
      await page.waitForTimeout(600);
      const at = `${beat.nodeId}, ${w}x${h}, hints at ${hints}%`;
      const drawn = (await visibleTexts(page)).filter((text) => text.scene === SPLASH);
      expect(
        drawn.map((text) => text.text),
        `the key hint is up: ${at}`,
      ).toContain("Space");
      expect(
        drawn.some((text) => text.text.startsWith(line)),
        `the story line is up: ${at}`,
      ).toBe(true);
      const boxes = drawn.map((text) => boxOf(text, line));
      for (const [index, a] of boxes.entries()) {
        expect(a.left, `"${a.text}" clears the left edge: ${at}`).toBeGreaterThanOrEqual(0);
        expect(a.right, `"${a.text}" clears the right edge: ${at}`).toBeLessThanOrEqual(w);
        expect(a.top, `"${a.text}" clears the top edge: ${at}`).toBeGreaterThanOrEqual(0);
        expect(a.bottom, `"${a.text}" clears the bottom edge: ${at}`).toBeLessThanOrEqual(h);
        for (const b of boxes.slice(index + 1)) {
          const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
          expect(apart, `"${a.text}" and "${b.text}" overlap: ${at}`).toBe(true);
        }
      }
      await page.evaluate((key) => (window as any).__mcGame.scene.stop(key), SPLASH);
    }
  }
  expect(errors).toEqual([]);
});
