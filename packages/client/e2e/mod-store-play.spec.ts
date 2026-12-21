import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import {
  activeScenes,
  clickText,
  findText,
  focusRect,
  installPageHelpers,
  isSceneUp,
  pressEndTurn,
  settle,
  trackPageErrors,
  waitFor,
} from "./helpers.js";
import {
  communityHeroPackIds,
  communityPreconHero,
  communityPreconSetupCards,
  communityPreconId,
  serveCatalog,
  stageCatalog,
  answerModNotice,
} from "./pack-catalog-helpers.js";
import { clickStop, hasStop, seatDeckThroughTile, waitForScene } from "./wave6-helpers-a.js";
import { dealToFirstTurn, quietGuide } from "./wave6-helpers-b.js";
import { press } from "./x-men-helpers.js";

/** The pack picture texture keys (`art:pack:<id>@<version>/cards/<lang>/<code>.webp`) drawn now in the Board scene. */
const boardPackPictures = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    interface Obj {
      texture?: { key?: string };
      list?: Obj[];
      visible?: boolean;
    }
    const game = (
      window as unknown as { __mcGame: { scene: { getScene(key: string): { children: { list: Obj[] } } | null } } }
    ).__mcGame;
    const keys: string[] = [];
    const walk = (o: Obj): void => {
      if (o.visible === false) return;
      if (o.texture?.key?.startsWith("art:pack:")) keys.push(o.texture.key);
      for (const child of o.list ?? []) walk(child);
    };
    for (const child of game.scene.getScene("Board")?.children.list ?? []) walk(child);
    return keys;
  });

/**
 * The card ids (`x.<pack>.NN`) the first hero has in play, from the session store the Board draws: the play area and
 * everything attached, to the identity or to those cards (a Component upgrade attaches to Sentinel).
 */
const playAreaCardIds = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    const mod = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            game: {
              players: { playArea: string[]; identity: { instanceId: string } }[];
              instances: Record<string, { cardId: string; attachments?: string[] }>;
            };
          };
        };
      };
    };
    const game = mod.appSession().store.state.game;
    const player = game.players[0]!;
    const seen = new Set<string>();
    const walk = (id: string): void => {
      if (seen.has(id)) return;
      seen.add(id);
      for (const child of game.instances[id]?.attachments ?? []) walk(child);
    };
    for (const id of [player.identity.instanceId, ...player.playArea]) walk(id);
    seen.delete(player.identity.instanceId);
    return [...seen].map((id) => game.instances[id]!.cardId);
  });

/** The game's round and step (`phase:kind`) now. */
const turnMarker = (page: Page): Promise<{ round: number; step: string }> =>
  page.evaluate(async () => {
    const mod = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game: { round: number; step: { phase: string; kind: string } } } } };
    };
    const game = mod.appSession().store.state.game;
    return { round: game.round, step: `${game.step.phase}:${game.step.kind}` };
  });

/** Whether the game waits on a decision (a response window, a choice). */
const choicePending = (page: Page): Promise<boolean> =>
  page.evaluate(async () => {
    const mod = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game?: { pendingChoice?: unknown } } } };
    };
    return mod.appSession().store.state.game?.pendingChoice != null;
  });

/** Declines every optional response waiting on the player (a few at most), the way a player who wants none would. */
async function declinePendingResponses(page: Page): Promise<void> {
  for (let i = 0; i < 5 && (await choicePending(page)); i++) {
    await waitForScene(page, "ChoiceOverlay");
    await settle(page);
    await clickText(page, "Decline", {
      sceneKey: "ChoiceOverlay",
      until: async () => !(await isSceneUp(page, "ChoiceOverlay")),
    });
    await settle(page);
  }
  expect(await choicePending(page), "no decision left open before End turn").toBe(false);
}

const identityPicture = (keys: readonly string[], face: "a" | "b"): boolean =>
  keys.some((key) => key.endsWith(`.01${face}.webp`));

/**
 * The name of a community pack hero's first hero form, when the hero has more than one (`additionalHeroForms`, as
 * Invisible Woman's Invisible and Psionic forms): the flip then opens "Which form?" rather than changing at once.
 */
function firstOfSeveralHeroForms(packId: string): string | null {
  const file = fileURLToPath(
    new URL(`../../../content-packs/community/${packId}/cards/x.${packId}.01a.json`, import.meta.url),
  );
  if (!existsSync(file)) return null;
  const card = JSON.parse(readFileSync(file, "utf8")) as {
    hero?: { faceName?: string };
    additionalHeroForms?: readonly unknown[];
  };
  return (card.additionalHeroForms?.length ?? 0) > 0 ? (card.hero?.faceName ?? null) : null;
}

/**
 * A community pack, installed from the Mod Store and played: the player's own path from the store to the table. The
 * catalog and every pack file are built from `content-packs/community/<id>` with the SDK and served through
 * `page.route`, so nothing reaches R2. Each pack's precon is the only seat ("Play 1 hero"); the setup screen must
 * show the table, "Deal it out" must reach the Board, and a turn must end, with no page error and no `[mc]` error
 * logged. (Regression: the setup screen's preview asked the base game's scenario builder for a pack's precon, threw
 * "no playable starter deck", and the screen after "Play 1 hero" stayed blank.)
 */
for (const packId of communityHeroPackIds()) {
  test(`install ${packId} from the Mod Store, seat its precon alone and play`, async ({ page, baseURL }) => {
    test.setTimeout(300_000);
    // Only this pack is built and listed (the SDK build takes a while, and each test runs in its own worker).
    const staged = await stageCatalog(baseURL!, [packId]);
    test.info().annotations.push({ type: "staged", description: staged.dir });
    const errors = trackPageErrors(page);
    const logged: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" && message.text().startsWith("[mc]")) logged.push(message.text());
    });
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);

    // The store: the pack's page, Install, and wait for the install to finish (Remove appears).
    // `unlock=all`: a house rule pack's precon is for an official hero (Hulk), which a fresh profile has still locked.
    await page.goto(`/?screen=mod-store&pack=${packId}&unlock=all`);
    await waitForScene(page, "ModStore");
    // The first visit shows Deadpool and Spider-Man's heads-up over the store, and it holds the store's input until
    // it is answered: a press on Install would never reach the store.
    await answerModNotice(page);
    await settle(page);
    await clickText(page, "INSTALL (", { sceneKey: "ModStore", timeoutMs: 30_000 });
    await waitFor(
      async () => ((await findText(page, "REMOVE", "ModStore")).length > 0 ? true : null),
      `${packId} installs`,
      90_000,
    );
    await settle(page);

    // Back to the title (Escape steps out a screen at a time), then a new game.
    for (let i = 0; i < 10 && !(await activeScenes(page)).includes("Title"); i++) {
      await page.keyboard.press("Escape");
      await settle(page);
      await page.waitForTimeout(500);
    }
    await waitForScene(page, "Title");
    await settle(page);
    await clickText(page, "NEW GAME", { sceneKey: "Title" });
    await waitForScene(page, "ScenarioSelect");
    await waitFor(async () => (await hasStop(page, "next", "ScenarioSelect")) || null, "scenario list", 15_000);
    await clickStop(page, "scenario:rhino", "ScenarioSelect");
    await settle(page);
    await clickStop(page, "next", "ScenarioSelect");
    await waitForScene(page, "Seats");
    await waitFor(
      async () =>
        (await hasStop(page, "hero-search", "Seats")) || (await hasStop(page, "hero-search-toggle", "Seats"))
          ? true
          : null,
      "hero search",
      10_000,
    );
    // On a phone the hero search sits behind the magnifier.
    if (!(await hasStop(page, "hero-search", "Seats"))) await clickStop(page, "hero-search-toggle", "Seats");
    await seatDeckThroughTile(page, `precon:${communityPreconId(packId)}`, { search: communityPreconHero(packId) });
    await settle(page);
    await clickStop(page, "play", "Seats");

    // The table: the setup screen drew (it did not throw), and dealing reaches the Board.
    await waitForScene(page, "Setup");
    await settle(page);
    await clickText(page, "Deal it out", { sceneKey: "Setup" });
    await dealToFirstTurn(page);
    expect(await activeScenes(page)).toContain("Board");
    // The precon's setup ran: every card it puts into play at setup is in the hero's play area.
    const inPlay = await playAreaCardIds(page);
    for (const cardId of communityPreconSetupCards(packId))
      expect(inPlay, `${cardId} is in play after setup`).toContain(cardId);
    // A hero pack with an alter-ego picture (`01b`): the game starts in alter-ego form, so the table draws the 01b
    // picture and not the hero's 01a; flipping to the hero swaps them (the face picks the picture, not only the card).
    if (
      existsSync(
        fileURLToPath(
          new URL(`../../../content-packs/community/${packId}/cards/en/x.${packId}.01b.webp`, import.meta.url),
        ),
      )
    ) {
      await waitFor(
        async () => (identityPicture(await boardPackPictures(page), "b") ? true : null),
        `${packId}'s alter-ego picture at game start`,
        15_000,
      );
      expect(identityPicture(await boardPackPictures(page), "a")).toBe(false);
      const flip = await waitFor(() => focusRect(page, "basic:changeForm"), "the flip control", 15_000);
      await press(page, test.info().project.name === "phone", flip.x + flip.width / 2, flip.y + flip.height / 2);
      // A hero with several hero forms is asked which one; the first (the 01a picture's) is picked, the leftmost
      // option on the "Which form?" bar, in the row of its Cancel (a phone's bar has no "Which form?" title).
      const formName = firstOfSeveralHeroForms(packId);
      if (formName !== null) {
        const option = await waitFor(
          async () => {
            const [cancel] = await findText(page, "Cancel", "Board");
            if (!cancel) return null;
            const options = (await findText(page, formName, "Board"))
              .filter((match) => Math.abs(match.y - cancel.y) < 30 && match.x < cancel.x)
              .sort((a, b) => a.x - b.x);
            return options[0] ?? null;
          },
          `${packId}'s first hero form on "Which form?"`,
          15_000,
        );
        await press(page, test.info().project.name === "phone", option.x, option.y);
      }
      await waitFor(
        async () => {
          const keys = await boardPackPictures(page);
          return identityPicture(keys, "a") && !identityPicture(keys, "b") ? true : null;
        },
        `${packId}'s hero picture after the flip`,
        15_000,
      );
    }
    // A response the flip or the deal opened (Night Thrasher's Drop In, "after you change to hero form", when it is in
    // the opening hand) is declined first: End turn is not offered while it waits, and `pressEndTurn` would read its
    // sheet as the turn ending (#1154).
    await declinePendingResponses(page);
    // End turn takes effect: the game moves on from the turn it was in (or a new round starts), not just a press on the Board.
    const before = await turnMarker(page);
    expect(before.step).toMatch(/^player:/);
    await pressEndTurn(page);
    await waitFor(
      async () => {
        const now = await turnMarker(page);
        return now.round > before.round || now.step !== before.step ? true : null;
      },
      "End turn ends the player turn",
      15_000,
    );
    await settle(page);
    expect(await activeScenes(page)).toContain("Board");
    expect(logged).toEqual([]);
    expect(errors).toEqual([]);
    staged.dispose();
  });
}
