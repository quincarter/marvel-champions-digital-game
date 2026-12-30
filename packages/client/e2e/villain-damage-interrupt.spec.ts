import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { pressAt, settle, waitFor } from "./helpers.js";
import { villainDebugRect } from "./overlay-helpers.js";
import { manualPhase, SCENE } from "./table-layouts/villain-helpers.js";
import { installWave6Helpers, trackErrors, visibleTexts } from "./wave6-helpers-a.js";

/**
 * Issue #394 (reported by @zackburnley): on a phone, Backflip's interrupt window squeezed the attack's breakdown to one
 * line and cut its end, the damage total the player decides on. Played from the `?screen=villain-damage-interrupt`
 * jump: a real Rhino game paused on Backflip's window for 2 damage.
 */
test("Backflip's window keeps the attack's damage total on screen and says what it prevents", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, villainAutoAdvance: "off", flipEncounterCards: false, holdEncounterCards: false }),
    ),
  );
  // The reporter's phone: at 390 × 844 the whole line still fits, so the cut never happens there.
  if (phone) await page.setViewportSize({ width: 360, height: 788 });
  await installWave6Helpers(page);
  await page.goto("/?screen=villain-damage-interrupt");

  const start = await waitFor(() => villainDebugRect(page, "startRect"), "START VILLAIN PHASE", 30_000);
  await settle(page);
  if (phone) await page.touchscreen.tap(start.x + start.width / 2, start.y + start.height / 2);
  else await pressAt(page, start.x + start.width / 2, start.y + start.height / 2);
  await waitFor(() => villainDebugRect(page, "resolveRect"), "the interrupt window", 15_000);
  await settle(page);

  // What is drawn, not the Text's whole string: a cut line keeps its full `text` but draws only its first lines.
  const drawn = await waitFor(
    () =>
      page.evaluate(
        () =>
          (
            window as unknown as {
              __mcVillainPhaseDebug?: { breakdownBeat(): { shown: string; cut: boolean } | null };
            }
          ).__mcVillainPhaseDebug?.breakdownBeat() ?? null,
      ),
    "the attack's breakdown",
    10_000,
  );
  expect(drawn.shown).toMatch(/DAMAGE 2/);
  if (phone) {
    expect(drawn.cut).toBe(true);
    expect(drawn.shown).toMatch(/^DAMAGE 2 = /);
  }
  // The green stamp on the window says what Backflip saves before the player chooses.
  const texts = await visibleTexts(page);
  expect(texts.some((t) => t.text === "PREVENTS")).toBe(true);
  expect(texts.some((t) => t.text === "2 DAMAGE")).toBe(true);
  // And the hit points now and if it resolves, read off the engine resolving the window on a copy.
  expect(texts.some((t) => t.text === "Spider-Man: 10 HP now · 8 HP if it resolves")).toBe(true);
  // The window's two tags stay inside the screen: on a phone the second stacks under the first.
  const width = page.viewportSize()!.width;
  const tags = (await visibleTexts(page)).filter((t) => /^(CARD ABILITY|FROM YOUR HAND)/.test(t.text));
  expect(tags.map((t) => t.text)).toEqual(expect.arrayContaining(["FROM YOUR HAND"]));
  for (const t of tags) expect(t.x + t.w / 2).toBeLessThanOrEqual(width);
  await page.screenshot({ path: `test-results/villain-damage-interrupt-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

/** Every table layout with browser tests of its own but Classic, whose recap words the window its own way (above). */
const LAYOUTS = readdirSync(fileURLToPath(new URL("./table-layouts/", import.meta.url)), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== "classic")
  .map((entry) => entry.name);

for (const layout of LAYOUTS)
  for (const language of ["en", "es"] as const)
    test(`the step panel says what Backflip prevents and what each press comes to: ${layout}, ${language}`, async ({
      page,
    }, info) => {
      test.setTimeout(120_000);
      const phone = info.project.name === "phone";
      const errors = trackErrors(page);
      // The smallest phone the game is made for.
      if (phone) await page.setViewportSize({ width: 375, height: 667 });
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
            (b) =>
              Math.abs(a.x - b.x) < (a.w + b.w) / 2 - spare * 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - spare * 2,
          )
          .map((b) => `${a.text} / ${b.text}`),
      );
      expect(over).toEqual([]);
      expect(errors).toEqual([]);
    });
