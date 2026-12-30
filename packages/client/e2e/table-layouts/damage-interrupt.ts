import { expect, type Page } from "@playwright/test";
import { pressAt, settle, waitFor } from "../helpers.js";
import { villainDebugRect } from "../overlay-helpers.js";
import { trackErrors, visibleTexts } from "../wave6-helpers-a.js";
import { SCENE, manualPhase } from "./villain-helpers.js";

/**
 * The step panel says what Backflip prevents and what each press comes to, whole and with nothing written over anything
 * else (#394). `phone`: the narrow buttons' short wording.
 */
export async function saysWhatBackflipPrevents(
  page: Page,
  layout: string,
  language: "en" | "es",
  phone: boolean,
): Promise<void> {
  const errors = trackErrors(page);
  await manualPhase(page, layout, { appLanguage: language, cardLanguage: language });
  await page.goto("/?screen=villain-damage-interrupt");
  const start = await waitFor(() => villainDebugRect(page, "startRect"), "START VILLAIN PHASE", 30_000);
  await settle(page);
  await pressAt(page, start.x + start.width / 2, start.y + start.height / 2);
  await waitFor(() => villainDebugRect(page, "resolveRect"), "the interrupt window", 15_000);
  await settle(page);

  const texts = (await visibleTexts(page)).filter((text) => text.scene === SCENE);
  const wanted =
    language === "en"
      ? [
          "PREVENTS 2 DAMAGE",
          // A phone's narrow buttons have the short wording, at the same size.
          phone ? "0 damage" : "Take 0 damage",
          phone ? "2 damage" : "Take 2 damage",
          /Spider-Man: 10 HP now · 8 HP if it resolves/,
          "Damage",
        ]
      : [
          "EVITA 2 DE DAÑO",
          phone ? "0 de daño" : "Recibes 0 de daño",
          phone ? "2 de daño" : "Recibes 2 de daño",
          /Spider-Man: 10 PV ahora · 8 PV si/,
          "Daño",
        ];
  const { width, height } = page.viewportSize()!;
  for (const words of wanted) {
    const found = texts.find(({ text }) => (typeof words === "string" ? text === words : words.test(text)));
    expect(found, `${words} in ${JSON.stringify(texts.map(({ text }) => text))}`).toBeDefined();
    const { x, y, w, h } = found!;
    expect(x - w / 2).toBeGreaterThanOrEqual(0);
    expect(x + w / 2).toBeLessThanOrEqual(width);
    expect(y + h / 2).toBeLessThanOrEqual(height);
  }
  // Nothing is written over anything else, the key glyphs on the buttons included. A line's box has room to spare.
  const spare = 3;
  const over = texts.flatMap((a, index) =>
    texts
      .slice(index + 1)
      .filter(
        (b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - spare * 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - spare * 2,
      )
      .map((b) => `${a.text} / ${b.text}`),
  );
  expect(over).toEqual([]);
  expect(errors).toEqual([]);
}
