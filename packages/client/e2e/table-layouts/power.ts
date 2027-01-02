import { expect, test, type Page } from "@playwright/test";
import { clickFocus, focusRect, settle, trackPageErrors, waitFor } from "../helpers.js";
import { declineMulligans, openApp, startGame } from "../wave6-helpers-b.js";
import { centre, landed, tableStill } from "./shared.js";

/** A hero's power over their attack: a real sheet from `art/powers/`, loaded, drawn and taken away. */

type OpenGame = (page: Page) => Promise<void>;

interface Sheets {
  readonly loaded: readonly string[];
  /** Those of them drawn now. */
  readonly drawn: readonly string[];
}

const sheets = (page: Page): Promise<Sheets> =>
  page.evaluate(() => {
    const { scene, textures } = (
      window as unknown as {
        __mcGame: {
          textures: { getTextureKeys(): string[] };
          scene: {
            getScene(key: string): {
              children: { list: { textures?: readonly { key: string }[]; visible: boolean }[] };
            };
          };
        };
      }
    ).__mcGame;
    const ours = (key: string | undefined): boolean => key?.startsWith("art/powers/") ?? false;
    return {
      loaded: textures.getTextureKeys().filter(ours),
      drawn: scene
        .getScene("Board")
        .children.list.filter((object) => object.visible && Array.isArray(object.textures))
        .flatMap((object) => object.textures!.map((texture) => texture.key).filter(ours)),
    };
  });

async function readyToAttack(page: Page, openGame: OpenGame): Promise<void> {
  await openGame(page);
  await tableStill(page);
  await clickFocus(page, "basic:changeForm");
  await waitFor(() => focusRect(page, "basic:attack"), "Attack is offered");
  await landed(page);
  await settle(page);
}

export function powersPlay(openGame: OpenGame): void {
  test.describe("with motion", () => {
    test.use({ reducedMotion: "no-preference" });

    test("plays over the attack and is gone after it", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await readyToAttack(page, openGame);
      await waitFor(
        async () => (await sheets(page)).loaded.includes("art/powers/spider-man") || null,
        "his sheet is loaded",
      );
      const attack = centre((await focusRect(page, "basic:attack"))!);
      await page.mouse.click(attack.x, attack.y);
      await waitFor(async () => (await sheets(page)).drawn.length > 0 || null, "the power is drawn over the attack");
      await landed(page);
      expect((await sheets(page)).drawn).toEqual([]);
      expect(errors).toEqual([]);
    });
  });

  test.describe("under reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("loads no sheet at all", async ({ page }) => {
      const asked: string[] = [];
      page.on("request", (request) => void asked.push(request.url()));
      await readyToAttack(page, openGame);
      expect(asked.filter((url) => /\/spider-man[^/]*\.webp/.test(url))).toEqual([]);
      expect(await sheets(page)).toEqual({ loaded: [], drawn: [] });
    });
  });
}

const KICK = "01005";

/** On an iPhone, where the fewest sheets fit: a card's own power is loaded in time beside three heroes' usual ones. */
export function kickPlays(keepLayout: (page: Page) => Promise<unknown>): void {
  test.describe("Swinging Web Kick with three heroes", () => {
    test.use({
      reducedMotion: "no-preference",
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    });

    test("plays its own power", async ({ page }) => {
      test.setTimeout(240_000);
      const errors = trackPageErrors(page);
      await keepLayout(page);
      await openApp(page);
      await startGame(page, {
        scenarioId: "rhino",
        decks: ["core-spider-man-justice", "core-iron-man-aggression", "core-captain-marvel-leadership"],
        seed: 7,
        stack: { players: { 0: [KICK] } },
      });
      await declineMulligans(page);
      await tableStill(page);
      await send(page, "changeForm");
      await landed(page);
      await waitFor(
        async () => (await sheets(page)).loaded.some((key) => key.startsWith("art/powers/spider-man-kick")) || null,
        "the kick is loaded",
      );
      await send(page, "playCard");
      await waitFor(
        async () => (await sheets(page)).drawn.some((key) => key.startsWith("art/powers/spider-man-kick")) || null,
        "the kick is drawn",
      );
      expect(errors).toEqual([]);
    });
  });
}

/** The first hero changes form, or plays the kick for as few cards of the hand as it takes. */
async function send(page: Page, kind: "changeForm" | "playCard"): Promise<void> {
  const error = await page.evaluate(
    async ([kind, kick]) => {
      const { appSession } = (await import("/src/session.ts")) as unknown as {
        appSession: () => {
          store: {
            dispatch(command: object): Promise<void>;
            state: {
              error: string | null;
              game: {
                players: { playerId: string; hand: string[] }[];
                instances: Record<string, { cardId: string }>;
              };
              legal: {
                actions: { legal: { action: { kind: string; instanceId: string }; example: object }[] };
              };
            };
          };
        };
      };
      const { store } = appSession();
      const { game, legal } = store.state;
      const me = game.players[0]!;
      if (kind === "changeForm") {
        await store.dispatch({ type: "changeForm", playerId: me.playerId });
        return store.state.error;
      }
      const play = legal.actions.legal.find(
        ({ action }) => action.kind === "playCard" && game.instances[action.instanceId]!.cardId === kick,
      );
      if (!play) return "the kick cannot be played";
      const others = me.hand.filter((id) => id !== play.action.instanceId);
      for (let paid = 0; paid <= others.length; paid++) {
        const payment = others.slice(0, paid).map((id) => ({ fromHand: id }));
        await store.dispatch({ ...play.example, payment });
        if (!store.state.error) return null;
      }
      return store.state.error;
    },
    [kind, KICK] as const,
  );
  expect(error).toBeNull();
}
