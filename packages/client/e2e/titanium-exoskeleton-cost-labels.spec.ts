import { expect, test, type Page } from "@playwright/test";
import { pressUntil, settle } from "./helpers.js";
import { installWave6Helpers, visibleTexts } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { SHOT, boardUp, press, pressCard, startDevGame, waitForBoardText } from "./x-men-helpers.js";

/**
 * Issue #1608: Titanium Exoskeleton's (40091) Hero Action, "spend 3 resources of any type or remove a confused or stunned
 * status card from attached enemy", showed two identical "PAY THIS COST" buttons on the red cost-choice bar when the
 * enemy held both status cards. The dev game (`store/dev-titanium-exoskeleton-game.ts`) plays to that turn; the card is
 * opened, its ability pressed, and the bar must name each branch by the status card it removes, in English and Spanish.
 */

/** Titanium Exoskeleton's instance and the name of the enemy it is attached to, read from the page's own store. */
const titanium = (page: Page): Promise<{ id: string; host: string }> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            game: {
              instances: Record<string, { instanceId: string; cardId: string; attachedTo: string | null }>;
              cardPool: Record<string, { name: string }>;
            };
          };
        };
      };
    };
    const game = appSession().store.state.game;
    const card = Object.values(game.instances).find((i) => i.cardId === "40091" && i.attachedTo !== null)!;
    return { id: card.instanceId, host: game.cardPool[game.instances[card.attachedTo!]!.cardId]!.name };
  });

const branches = async (page: Page): Promise<string[]> =>
  (await visibleTexts(page))
    .filter((t) => t.scene === "Board" && /^(remove|quita) /i.test(t.text))
    .map((t) => t.text.toLowerCase());

for (const lang of ["en", "es"] as const) {
  test(`Titanium Exoskeleton's pay choice names each status card it removes (${lang})`, async ({ page }, info) => {
    test.setTimeout(180_000);
    const phone = info.project.name === "phone";
    const shot = (name: string) =>
      SHOT ? page.screenshot({ path: `${SHOT}/titanium-exoskeleton-${lang}-${info.project.name}-${name}.png` }) : null;
    if (lang === "es") {
      await page.addInitScript(() =>
        localStorage.setItem("mc-settings", JSON.stringify({ version: 1, cardLanguage: "es" })),
      );
    }
    await installWave6Helpers(page);
    await openApp(page);
    await startDevGame(page, "startTitaniumExoskeletonDevGame");
    await boardUp(page);
    const { id, host } = await titanium(page);

    if (phone) {
      // The phone board shows one zone at a time: the enemy and its attachment are on the enemies tab.
      const tab = await waitForBoardText(page, /^(enemies|enemigos)$/i, "the enemies tab");
      await press(page, phone, tab.x, tab.y);
      await settle(page, { quietMs: 300, maxMs: 2000 });
    }

    // The card opens Inspect; its ability button starts the use.
    const abilityButton = async () =>
      (await visibleTexts(page)).find(
        (t) =>
          t.scene === "InspectOverlay" &&
          /^(use|usar)\b|remove|quita|discard this card|descarta esta carta/i.test(t.text),
      );
    await pressUntil(
      page,
      () => pressCard(page, phone, id),
      async () => (await abilityButton()) !== undefined,
      "Titanium Exoskeleton's Inspect sheet with its ability",
    );
    const use = (await abilityButton())!;
    await press(page, phone, use.x, use.y);
    await waitForBoardText(page, /^(Pick how to pay|Elige cómo pagar) →$/i, "the either/or cost question");
    await settle(page, { quietMs: 400, maxMs: 3000 });
    await shot("bar");

    const name = host.toLowerCase();
    const expected =
      lang === "en"
        ? [`remove confused from ${name}`, `remove stunned from ${name}`]
        : [`quita confundido de ${name}`, `quita aturdido de ${name}`];
    await expect.poll(() => branches(page), { timeout: 10_000 }).toEqual(expect.arrayContaining(expected));
    expect(
      (await visibleTexts(page)).some((t) => t.scene === "Board" && /^(pay this cost|paga este coste)$/i.test(t.text)),
      "no branch is a bare 'pay this cost'",
    ).toBe(false);
  });
}
