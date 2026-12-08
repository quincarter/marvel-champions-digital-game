import { expect, test, type Page } from "@playwright/test";
import { findText, settle, waitFor } from "./helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { inspectAt, openApp, startGame } from "./wave6-helpers-b.js";
import { press, SHOT } from "./x-men-helpers.js";

/**
 * Issue #1339: The Grand Collection's "Hero Action: … → discard 1 card from The Collection" as an alter-ego. The
 * engine refuses it for form (a Hero Action), and the table used to show nothing on the scheme and the engine's log
 * sentence in Inspect ("16073b.the-grand-collection-action requires hero form"), so it read as a dead button. The
 * scheme now says "Hero form only", Inspect names the form, and once the player flips the usable line is back. As a
 * hero, the either/or cost bar's red title read as the button to press and did nothing; it now points at the choices.
 */

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Past setup's prompts (the mulligan and any other) with their least answer, the way the store tests do. */
const answerSetup = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            legal?: { actions: { kind: string; choice?: { minSelections: number; options: { optionId: string }[] } } };
          };
          resolveChoice(ids: string[]): Promise<void>;
        };
      };
    };
    const { store } = appSession();
    for (let guard = 0; guard < 20 && store.state.legal?.actions.kind === "choice"; guard++) {
      const choice = store.state.legal.actions.choice!;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
    }
  });

const flipForm = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: { legal?: { actions: { kind: string; legal?: { action: { kind: string }; example: unknown }[] } } };
          dispatch(command: unknown): Promise<void>;
        };
      };
    };
    const { store } = appSession();
    const flip = store.state.legal?.actions.legal?.find((entry) => entry.action.kind === "changeForm");
    if (!flip) throw new Error("no change-form action");
    await store.dispatch(flip.example);
  });

const mainSchemeRect = (page: Page): Promise<Box> =>
  waitFor(
    () =>
      page.evaluate(async () => {
        const { appSession } = (await import("/src/session.ts")) as unknown as {
          appSession: () => { store: { state: { game?: { mainScheme: { instanceId: string } } } } };
        };
        const id = appSession().store.state.game!.mainScheme.instanceId;
        return (
          (window as unknown as { __mcBoardDebug?: { hitRect(i: string): Box | null } }).__mcBoardDebug?.hitRect(id) ??
          null
        );
      }),
    "the main scheme on the table",
    15_000,
  );

test("issue #1339: The Grand Collection's Hero Action names the form it needs as an alter-ego and opens its cost as a hero", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name !== "desktop";
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await openApp(page);
  await startGame(page, { scenarioId: "infiltrate-the-museum", decks: ["groot-protection"], seed: 2026 });
  await answerSetup(page);
  await settle(page);

  // A phone shows one tab of the board at a time: the scheme is on the Threat tab.
  if (phone) {
    const tab = await waitFor(
      async () => (await findText(page, "THREAT")).find((t) => t.text.trim().toUpperCase() === "THREAT") ?? null,
      "the Threat tab",
      15_000,
    );
    await press(page, phone, tab.x, tab.y);
    await settle(page, { quietMs: 400, maxMs: 3000 });
  }

  // The scheme names the ability and the form it needs, where the usable line would be. A phone's scheme row has no room
  // under The Collection's count for either line (the usable one gives way there too), so there Inspect carries it.
  if (!phone)
    await waitFor(async () => (await findText(page, "Hero form only", "Board"))[0] ?? null, "the Hero form only line");
  if (SHOT) await page.screenshot({ path: `${SHOT}/grand-collection-alter-ego-${info.project.name}.png` });

  // Opened the way a player does: a right-click on the scheme, or a press-and-hold on its name on a phone.
  const name = await waitFor(
    async () => (await findText(page, "The Grand Collection", "Board"))[0] ?? null,
    "the scheme's name",
  );
  await inspectAt(
    page,
    phone
      ? { x: name.x - name.w / 2, y: name.y - name.h / 2, width: name.w, height: name.h }
      : await mainSchemeRect(page),
    phone ? "hold" : "right",
  );
  await settle(page, { quietMs: 500, maxMs: 3000 });
  await waitFor(
    async () => (await findText(page, "Only usable in hero form", "InspectOverlay"))[0] ?? null,
    "Inspect's flip-to-hero line",
  );
  expect(await findText(page, "16073b", "InspectOverlay")).toEqual([]);
  if (SHOT) await page.screenshot({ path: `${SHOT}/grand-collection-alter-ego-inspect-${info.project.name}.png` });
  await page.keyboard.press("Escape");
  await settle(page, { quietMs: 400, maxMs: 3000 });

  // As a hero the ability is offered again, and the note is gone.
  await flipForm(page);
  await settle(page, { quietMs: 500, maxMs: 4000 });
  if (!phone) {
    await waitFor(
      async () => ((await findText(page, "Hero form only", "Board")).length === 0 ? true : null),
      "the note leaves once the player is a hero",
    );
    // The scheme's own line ("▶ exhaust your identity or spend 2"), not any other card's usable ability.
    await waitFor(
      async () => (await findText(page, "▶", "Board")).find((t) => /exhaust[\s\S]*spend 2/i.test(t.text)) ?? null,
      "the scheme's usable ability line",
    );
  }
  if (SHOT) await page.screenshot({ path: `${SHOT}/grand-collection-hero-${info.project.name}.png` });

  // Gareth's follow-up: as a hero, Inspect's button opens the either/or cost over the hand. Its red title used to read as
  // the button and did nothing; it now points at the two choices, and picking one moves on to the card to discard.
  const heroName = await waitFor(
    async () => (await findText(page, "The Grand Collection", "Board"))[0] ?? null,
    "the scheme's name, as a hero",
  );
  await inspectAt(
    page,
    phone
      ? { x: heroName.x - heroName.w / 2, y: heroName.y - heroName.h / 2, width: heroName.w, height: heroName.h }
      : await mainSchemeRect(page),
    phone ? "hold" : "right",
  );
  await settle(page, { quietMs: 500, maxMs: 3000 });
  const use = await waitFor(
    async () =>
      (await findText(page, "The Grand Collection —", "InspectOverlay")).find((t) => /exhaust/i.test(t.text)) ?? null,
    "Inspect's button for the Hero Action",
  );
  await press(page, phone, use.x, use.y);
  await settle(page, { quietMs: 500, maxMs: 3000 });
  const title = await waitFor(
    async () => (await findText(page, "Pick how to pay", "Board"))[0] ?? null,
    "the cost bar's title",
  );
  await press(page, phone, title.x, title.y);
  await settle(page, { quietMs: 400, maxMs: 3000 });
  if (SHOT) await page.screenshot({ path: `${SHOT}/grand-collection-pay-${info.project.name}.png` });
  const exhaust = await waitFor(
    // A phone's bar shortens the label ("EXHAUST YOU…").
    async () => (await findText(page, "EXHAUST YOU", "Board"))[0] ?? null,
    "the exhaust-your-hero choice, still up after a press on the title",
  );
  await press(page, phone, exhaust.x, exhaust.y);
  await waitFor(
    () =>
      page.evaluate(async () => {
        const { appSession } = (await import("/src/session.ts")) as unknown as {
          appSession: () => { store: { state: { legal?: { actions: { kind: string } } } } };
        };
        return appSession().store.state.legal?.actions.kind === "choice" ? true : null;
      }),
    "the pick of a card to discard from The Collection",
  );
  if (SHOT) await page.screenshot({ path: `${SHOT}/grand-collection-pick-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
