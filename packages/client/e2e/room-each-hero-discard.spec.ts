import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { activeScenes, clickText, waitFor } from "./helpers.js";
import { installWave6Helpers, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { answerChoice, quietGuide } from "./wave6-helpers-b.js";
import { test } from "./live-room-helpers.js";

/**
 * "Each hero discards N cards" as a cost, answered by each paying seat on its own device (issue #1218, the owner's review
 * of PR #1232): a two-seat co-op room started through `?screen=room-play-host&each=1` and `?screen=room-play-guest`
 * (`scenes/boot-dev-jump.ts`), where both seats play a deck of one test support, "Tidal Toll"
 * (`scenes/dev-room-each-discard.ts`): "Action: Each player discards 1 card from hand -> discard this card." (Atlantis'
 * `cost.eachPlayer.discardFromHand`, without `heroesOnly` so no seat has to flip first.)
 *
 * The host (seat 1) plays the card and uses its Action with no discard named. The engine opens one `chooseCostCards`
 * decision per paying seat, in player order, each that seat's own: seat 1's sheet is on seat 1's device only, and once
 * it is answered seat 2's is on seat 2's device only. A seat cannot answer for the other: the store's seat gate refuses
 * it on either device, and a guest's `resolveChoice` for seat 1's decision, sent past the store straight to the engine
 * host (so it goes to the room as a proposal), is refused by the room and the host's engine and adds nothing to the log.
 * The real room server is `live-room-helpers.ts`. Written for the PR's local gate; not run by CI.
 */

async function open(browser: Browser, baseURL: string, url: string): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    baseURL,
    locale: "en-US",
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  await installWave6Helpers(page);
  await quietGuide(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, villainAutoAdvance: "off", flipEncounterCards: false, holdEncounterCards: false }),
    ),
  );
  await page.goto(url);
  return { context, page };
}

interface Facts {
  readonly pending: {
    readonly id: string;
    readonly player: string;
    readonly kind: string;
    readonly options: string[];
  } | null;
  readonly hands: Record<string, string[]>;
  readonly discards: Record<string, string[]>;
  /** The legal `useAbility` entry for the test support, when this device is the one acting. */
  readonly use: Record<string, unknown> | null;
  readonly play: Record<string, unknown> | null;
}

/** What this device's table shows: the open decision, each hero's hand and discard, and the legal examples. */
const facts = (page: Page): Promise<Facts> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            game?: {
              pendingChoice?: {
                choiceId: string;
                playerId: string;
                prompt: { kind: string };
                options: { optionId: string }[];
              } | null;
              players: { playerId: string; hand: string[]; discard: string[] }[];
              instances: Record<string, { cardId: string }>;
            };
            legal?: { actions: { legal?: { action: { kind: string }; example: Record<string, unknown> }[] } };
          };
        };
      };
    };
    const { game, legal } = appSession().store.state;
    const choice = game?.pendingChoice ?? null;
    const entries = legal?.actions.legal ?? [];
    return {
      pending: choice
        ? {
            id: choice.choiceId,
            player: choice.playerId,
            kind: choice.prompt.kind,
            options: choice.options.map((option) => option.optionId),
          }
        : null,
      hands: Object.fromEntries((game?.players ?? []).map((p) => [p.playerId, [...p.hand]])),
      discards: Object.fromEntries((game?.players ?? []).map((p) => [p.playerId, [...p.discard]])),
      use:
        entries.find(
          (e) => e.action.kind === "useAbility" && String(e.example.abilityId).startsWith("x.e2e-each-discard."),
        )?.example ?? null,
      play:
        entries.find(
          (e) =>
            e.action.kind === "playCard" &&
            game?.instances[String(e.example.cardInstanceId)]?.cardId.startsWith("x.e2e-each-discard."),
        )?.example ?? null,
    };
  });

/** A command through the store's own door (`__mcDispatch`), which refuses a hero this device does not act for. */
const viaStore = (page: Page, command: unknown): Promise<boolean> =>
  page.evaluate(
    (c) => (globalThis as unknown as { __mcDispatch: (c: unknown) => Promise<boolean> }).__mcDispatch(c),
    command,
  );

/** A command straight to the engine host, past the store's seat gate: on a guest it goes to the room as a proposal. */
const pastStore = (page: Page, command: unknown): Promise<boolean> =>
  page.evaluate(async (c) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { host: { dispatch: (c: unknown) => Promise<{ ok: boolean }> } };
    };
    try {
      return (await appSession().host.dispatch(c)).ok;
    } catch {
      return false;
    }
  }, command);

const hasSheet = async (page: Page): Promise<boolean> => (await activeScenes(page)).includes("ChoiceOverlay");

const hasLine = async (page: Page, line: RegExp): Promise<boolean> =>
  (await visibleTexts(page)).some((t) => t.scene === "Board" && line.test(t.text.replace(/^[^\w]+/, "").trim()));

test("each paying seat answers its own discard on its own device, and neither can answer for the other", async ({
  browser,
  baseURL,
  room,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(300_000);
  const host = await open(browser, baseURL!, "/?screen=room-play-host&name=Mara&setup=1&each=1");
  const code = await waitFor(
    async () => (await host.page.evaluate(() => (globalThis as { __mcRoomCode?: string | null }).__mcRoomCode)) ?? null,
    "the room code",
    60000,
  );
  const guest = await open(browser, baseURL!, `/?screen=room-play-guest&code=${code}&name=Ava&each=1`);
  try {
    await waitForScene(host.page, "SetupDeal", 60000);
    await waitForScene(guest.page, "SetupDeal", 60000);
    await clickText(host.page, "Keep all", { sceneKey: "SetupDeal", timeoutMs: 45000 });
    await clickText(guest.page, "Keep all", { sceneKey: "SetupDeal", timeoutMs: 45000 });
    await waitForScene(host.page, "Board", 60000);
    await waitForScene(guest.page, "Board", 60000);
    await waitFor(async () => ((await hasLine(host.page, /^Your turn/)) ? true : null), "the host's turn", 45000);

    // Seat 1 plays the card (free) and then has its Action to use.
    const play = (await waitFor(async () => (await facts(host.page)).play, "a playable card", 30000)) as Record<
      string,
      unknown
    >;
    expect(await viaStore(host.page, play)).toBe(true);
    const use = (await waitFor(async () => (await facts(host.page)).use, "the Action to use", 30000)) as Record<
      string,
      unknown
    >;
    const before = {
      host: (await facts(host.page)).hands["p1"]!,
      guest: (await facts(guest.page)).hands["p2"]!,
    };
    expect(before.host.length).toBeGreaterThanOrEqual(2);
    expect(before.guest.length).toBeGreaterThanOrEqual(2);

    // Use it with no discard named, so the engine asks each seat for its own.
    expect(await viaStore(host.page, { ...use, payment: [], costChoices: undefined })).toBe(true);

    // Seat 1's decision: a sheet on seat 1's device, none on seat 2's, though seat 2's table knows it is pending.
    const first = (await waitFor(
      async () => {
        const f = (await facts(host.page)).pending;
        return f && f.kind === "chooseCostCards" ? f : null;
      },
      "seat 1's discard decision",
      30000,
    ))!;
    expect(first.player).toBe("p1");
    expect(first.options.length).toBeGreaterThanOrEqual(2);
    await waitFor(async () => ((await hasSheet(host.page)) ? true : null), "seat 1's sheet", 15000);
    await waitFor(
      async () => ((await facts(guest.page)).pending?.id === first.id ? true : null),
      "seat 2's table seeing the decision",
      15000,
    );
    await guest.page.waitForTimeout(1500);
    expect(await hasSheet(guest.page)).toBe(false);

    // Seat 2 cannot answer it: not through the store, and not as a proposal the room relays to the host's engine.
    const logBefore = room.room()!.logLength();
    const pick = [first.options[0]!];
    expect(
      await viaStore(guest.page, {
        type: "resolveChoice",
        playerId: "p1",
        choiceId: first.id,
        selectedOptionIds: pick,
      }),
    ).toBe(false);
    expect(
      await pastStore(guest.page, {
        type: "resolveChoice",
        playerId: "p1",
        choiceId: first.id,
        selectedOptionIds: pick,
      }),
    ).toBe(false);
    expect(
      await pastStore(guest.page, {
        type: "resolveChoice",
        playerId: "p2",
        choiceId: first.id,
        selectedOptionIds: pick,
      }),
    ).toBe(false);
    await host.page.waitForTimeout(1500);
    expect((await facts(host.page)).pending?.id).toBe(first.id);
    expect((await facts(host.page)).hands["p1"]).toEqual(before.host);
    expect(room.room()!.logLength()).toBe(logBefore);

    // Seat 1 answers its own: its second card.
    await answerChoice(host.page, 1);
    const chosenByHost = first.options[1]!;

    // Seat 2's decision follows: now the sheet is on seat 2's device only.
    const second = (await waitFor(
      async () => {
        const f = (await facts(guest.page)).pending;
        return f && f.kind === "chooseCostCards" && f.id !== first.id ? f : null;
      },
      "seat 2's discard decision",
      30000,
    ))!;
    expect(second.player).toBe("p2");
    expect(second.options.every((id) => before.guest.includes(id))).toBe(true);
    await waitFor(async () => ((await hasSheet(guest.page)) ? true : null), "seat 2's sheet", 15000);
    await host.page.waitForTimeout(1500);
    expect(await hasSheet(host.page)).toBe(false);
    // Seat 1 cannot answer it either, through the store's seat gate.
    expect(
      await viaStore(host.page, {
        type: "resolveChoice",
        playerId: "p2",
        choiceId: second.id,
        selectedOptionIds: [second.options[0]!],
      }),
    ).toBe(false);
    expect((await facts(guest.page)).pending?.id).toBe(second.id);

    // Seat 2 answers its own: its third card.
    await answerChoice(guest.page, 2);
    const chosenByGuest = second.options[2]!;

    // The cost is paid and the effect resolved: each hand lost exactly the card its own player chose, and the support
    // went to seat 1's discard pile.
    await waitFor(
      async () => {
        const [h, g] = [await facts(host.page), await facts(guest.page)];
        return h.pending === null && g.pending === null && h.hands["p1"]!.length < before.host.length ? true : null;
      },
      "both discards paid",
      30000,
    );
    const after = { host: await facts(host.page), guest: await facts(guest.page) };
    expect(after.host.hands["p1"]).toEqual(before.host.filter((id) => id !== chosenByHost));
    expect(after.guest.hands["p2"]).toEqual(before.guest.filter((id) => id !== chosenByGuest));
    expect(after.host.discards["p1"]).toContain(chosenByHost);
    expect(after.guest.discards["p2"]).toContain(chosenByGuest);
    expect(after.host.discards["p1"]).toContain(String(use["cardInstanceId"]));
    expect(after.host.use).toBeNull();
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});
