import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickText, pressAt, settle, waitFor } from "./helpers.js";
import { continueRect, villainDebugRect } from "./overlay-helpers.js";
import { installWave6Helpers, trackErrors, visibleTexts } from "./wave6-helpers-a.js";
import type { Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * The docked villain phase from START to its recap, played from `?screen=villain-interrupt`: a real Rhino game paused on
 * Spider-Man's Spider-Sense. The jump opens the board on a phase already under way, so the recap never saw how it
 * began: it must not call Rhino's hit NO DAMAGE, nor print a starting number it does not know.
 */

const press = async (page: Page, phone: boolean, rect: Rect): Promise<void> => {
  await settle(page);
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  if (phone) await page.touchscreen.tap(x, y);
  else await pressAt(page, x, y);
  await settle(page);
};

const words = async (page: Page, scene: string): Promise<string[]> =>
  (await visibleTexts(page)).filter((entry) => entry.scene === scene).map((entry) => entry.text);

/** Takes no defense and flips every card on the way to the recap, and returns what each stage had on screen. */
async function playPhase(
  page: Page,
  phone: boolean,
  language: "en" | "es",
  shot: string,
): Promise<Record<"start" | "interrupt" | "held" | "defend" | "recap", string[]>> {
  await page.addInitScript(
    (cardLanguage) =>
      localStorage.setItem(
        "mc-settings",
        JSON.stringify({
          version: 1,
          cardLanguage,
          villainAutoAdvance: "off",
          boostSpotlight: "off",
          encounterSpotlight: "off",
          flipEncounterCards: false,
          holdEncounterCards: false,
        }),
      ),
    language,
  );
  await installWave6Helpers(page);
  await page.goto("/?screen=villain-interrupt");
  const seen = { start: [], interrupt: [], held: [], defend: [], recap: [] } as Record<string, string[]>;
  const stage = async (name: string): Promise<void> => {
    await settle(page);
    seen[name] = await words(page, "VillainPhaseOverlay");
    if (SHOT) await page.screenshot({ path: `${SHOT}/villain-phase-${shot}-${name}-${test.info().project.name}.png` });
  };
  const start = await waitFor(() => villainDebugRect(page, "startRect"), "START VILLAIN PHASE", 30_000);
  await stage("start");
  await press(page, phone, start);
  const resolve = await waitFor(() => villainDebugRect(page, "resolveRect"), "the interrupt window", 15_000);
  await stage("interrupt");
  await press(page, phone, resolve);
  const answer = await waitFor(() => villainDebugRect(page, "answerRect"), "the defend notice", 15_000);
  await stage("held");
  await press(page, phone, answer);
  const confirm = await waitFor(() => villainDebugRect(page, "confirmRect"), "the docked defend panel", 10_000);
  await stage("defend");
  const decline = await page.evaluate(() => {
    const debug = (window as any).__mcVillainPhaseDebug;
    return debug.defendOptionRect(debug.defendOptionIds()[0]) as Rect;
  });
  await press(page, phone, decline);
  await press(page, phone, confirm);
  await waitFor(
    async () => {
      if (await continueRect(page)) return true;
      for (const name of ["answerRect", "flipRect", "nextRect", "resolveRect"]) {
        const rect = await villainDebugRect(page, name);
        if (rect) {
          await press(page, phone, rect);
          return null;
        }
      }
      return null;
    },
    "the recap",
    90_000,
  );
  await stage("recap");
  return seen as Record<"start" | "interrupt" | "held" | "defend" | "recap", string[]>;
}

test("a recap that never saw the phase begin does not call a hit NO DAMAGE", async ({ page }, info) => {
  test.setTimeout(150_000);
  const errors = trackErrors(page);
  const { recap } = await playPhase(page, info.project.name === "phone", "en", "recap");
  // Rhino's 2 went through, so the hero's tile stands at 8 of 10.
  expect(recap).toContain("8");
  expect(recap.join("\n").toUpperCase()).not.toContain("NO DAMAGE");
  expect(
    recap.filter((text) => /^(\d+) → \1\b/.test(text)),
    "no number that goes nowhere",
  ).toEqual([]);
  expect(errors).toEqual([]);
});

test("the villain phase panel, its defend panel and its recap read in Spanish", async ({ page }, info) => {
  test.setTimeout(150_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  const { start, interrupt, held, defend, recap } = await playPhase(page, phone, "es", "es");
  const upper = (texts: string[]): string => texts.join("\n").toUpperCase();
  expect(upper(start)).toContain("EMPEZAR LA FASE");
  expect(upper(interrupt)).toContain("TU VENTANA DE INTERRUPCIÓN");
  expect(upper(interrupt)).toContain("USAR SPIDER-SENSE");
  expect(upper(held)).toContain("TU DECISIÓN — RHINO TE ATACA");
  expect(upper(defend)).toContain("RHINO TE ATACA");
  expect(upper(defend)).toContain("SIN DEFENSA");
  expect(upper(recap)).toContain("COLOCAR AMENAZA");
  // The words the panel had in English, and a sentence cut short with an ellipsis on a control.
  const english =
    /\b(VILLAIN|ROUND|SKIP|HIDE|RESOLVE|WINDOW|HAPPENING|FACEDOWN|ENCOUNTER|DEFENSE|DEFEND|EXHAUSTS?|READY|RECAP|THREAT|FIRST PLAYER|NO RESPONSES|ANSWER|DECISION|EVENT|AUTO-ADVANCE)\b/;
  for (const [stage, texts] of Object.entries({ start, interrupt, held, defend, recap })) {
    expect(
      texts.filter((text) => english.test(text.toUpperCase())),
      `English left at ${stage}`,
    ).toEqual([]);
  }
  expect(errors).toEqual([]);
});

test("a teammate's row offers its view in Spanish, in words that fit", async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => localStorage.setItem("mc-settings", '{"version":1,"cardLanguage":"es"}'));
  await installWave6Helpers(page);
  await page.goto("/?screen=board&fixture=drones&seats=3");
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "Board is up", 30_000);
  await settle(page);
  if (info.project.name === "phone") await clickText(page, "Equipo", { sceneKey: "Board", maxY: 100 });
  const shown = async (word: string) => (await words(page, "Board")).some((text) => text.toUpperCase() === word);
  await waitFor(async () => ((await shown("VER")) ? true : null), "the View buttons", 15_000);
  expect(await shown("VIEW")).toBe(false);
  if (SHOT) await page.screenshot({ path: `${SHOT}/seat-view-es-${info.project.name}.png` });
  expect(await shown("USAR"), "the Act button, whole").toBe(true);
  await clickText(page, "Ver", { sceneKey: "Board" });
  await waitFor(async () => ((await shown("ATRÁS")) ? true : null), "the way back to your own seat", 15_000);
});
