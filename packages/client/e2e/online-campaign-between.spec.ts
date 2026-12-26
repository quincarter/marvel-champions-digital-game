import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { activeScenes, clickText, settle, waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, routeStops, screens, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { answerChoice, quietGuide } from "./wave6-helpers-b.js";
import { openJoinLink, test } from "./live-room-helpers.js";

/**
 * Online campaigns, phase 2 (#1391, docs/online-campaigns.md section 5): the steps between scenarios with a guest in the room.
 * The host brings a fresh Sinister Motives run (Spider-Man and Captain Marvel, the `?screen=campaign-briefing&campaign=sm` dev jump)
 * into a room: the host holds the first hero, the guest the second. The host wins issue 1 (Manual adjust under Host rules) and
 * continues to the Aftermath, where the reputation track crosses node 1 and each hero is dealt S.H.I.E.L.D. Tech to keep, one
 * player at a time (an `eachSeat` choice). The guest's lobby opens the Between scenarios page; the host answers its own hero, then
 * the host's column for the guest's hero says "Waiting for <guest>" until the guest picks and confirms on its page, and the fold
 * goes on to the room lobby, which names the next issue, and the next issue deals on both. A second case drops the guest during
 * its question: the host sees "<guest> is away", answers for the hero, and the fold goes on.
 *
 * No Sinister Motives Aftermath at issue 1 asks a group (whole table) question or offers an optional reward, so the Fine/Wait and
 * Lock part is not played here and the reward toggle runs only where a reward is offered; the page's deck control is asserted, not
 * opened (the unit tests cover them). Two real contexts, as `online-campaign.spec.ts`; written for the local gate, not CI.
 */

const HOST_NAME = "Hosty";
const GUEST_NAME = "Guesty";
const storageFor = (baseURL: string, name: string) => ({
  cookies: [],
  origins: [
    {
      origin: baseURL,
      localStorage: [
        {
          name: "mc-settings",
          value: JSON.stringify({
            version: 1,
            missionCard: false,
            villainAutoAdvance: "on",
            flipEncounterCards: false,
            holdEncounterCards: false,
            onlineName: name,
          }),
        },
      ],
    },
  ],
});
interface Player {
  readonly context: BrowserContext;
  readonly page: Page;
}
async function newPlayer(browser: Browser, baseURL: string, name: string): Promise<Player> {
  const context = await browser.newContext({
    baseURL,
    locale: "en-US",
    reducedMotion: "reduce",
    viewport: { width: 1200, height: 900 },
    storageState: storageFor(baseURL, name),
  });
  const page = await context.newPage();
  await installWave6Helpers(page);
  await quietGuide(page);
  return { context, page };
}
const shown = async (page: Page, pattern: RegExp): Promise<true | null> =>
  (await visibleTexts(page)).some((t) => pattern.test(t.text)) ? true : null;
const stopKeys = async (page: Page, scene: string): Promise<string[]> =>
  (await routeStops(page, scene))?.stops.map((s) => s.key) ?? [];
async function lobbyCode(page: Page): Promise<string> {
  const text = await waitFor(
    async () => (await visibleTexts(page)).find((t) => /^[A-Z0-9]{3} [A-Z0-9]{3}$/.test(t.text.trim()))?.text,
    "the room code in the lobby",
    30000,
  );
  return text.replace(/\s/g, "");
}
async function answerBriefing(page: Page): Promise<void> {
  let lastSig = "";
  let repeats = 0;
  for (let step = 0; step < 60; step++) {
    const scenes = await screens(page);
    if (scenes.includes("CampaignOpener")) {
      await clickStop(page, "skip", "CampaignOpener");
      await settle(page);
      continue;
    }
    const keys = await stopKeys(page, "CampaignBriefing");
    if (keys.length === 0) {
      await settle(page);
      continue;
    }
    if (keys.includes("open")) return;
    const sig = keys.join("|");
    repeats = sig === lastSig ? repeats + 1 : 0;
    lastSig = sig;
    if (repeats > 12) throw new Error(`the Briefing is stuck, controls: ${sig}`);
    const first = (prefix: string): string | undefined => keys.find((k) => k.startsWith(prefix));
    const confirm = ["call-confirm", "rb-confirm", "role-confirm", "call-accept"].find((k) => keys.includes(k));
    const options = keys.filter((k) => k.startsWith("call-option:"));
    const pick =
      confirm ??
      first("role:") ??
      first("rb-card:") ??
      (options.length > 0 ? options[Math.min(repeats, options.length - 1)] : undefined) ??
      first("rb-chip:") ??
      keys.find((k) => k === "call-decline");
    // Open takes a moment to come on once the Briefing has nothing left to ask; `repeats` ends a Briefing that never does.
    if (!pick) {
      await settle(page);
      continue;
    }
    await clickStop(page, pick, "CampaignBriefing");
    await settle(page);
  }
  throw new Error("the Briefing never offered Open");
}
const dealt = async (page: Page): Promise<true | null> => {
  const scenes = await activeScenes(page);
  return scenes.includes("SetupDeal") || scenes.includes("Board") ? true : null;
};
interface Room {
  readonly host: Player;
  readonly guest: Player;
  readonly code: string;
}
async function openCampaignRoom(
  browser: Browser,
  baseURL: string,
  jump = "campaign-briefing&campaign=sm",
): Promise<Room> {
  const host = await newPlayer(browser, baseURL, HOST_NAME);
  const guest = await newPlayer(browser, baseURL, GUEST_NAME);
  try {
    await host.page.goto(`/?screen=${jump}`);
    await waitForScene(host.page, "CampaignBriefing", 60000);
    await settle(host.page);
    await host.page.goto("/?screen=online");
    await waitForScene(host.page, "Online", 30000);
    await clickStop(host.page, "host", "Online");
    await waitForScene(host.page, "RoomLobby", 30000);
    const code = await lobbyCode(host.page);
    await clickStop(host.page, "epicmode:change", "RoomLobby");
    await waitForScene(host.page, "RoomModePickerOverlay", 15000);
    await clickStop(host.page, "mode:campaign", "RoomModePickerOverlay");
    await clickStop(host.page, "play", "RoomModePickerOverlay");
    await waitForScene(host.page, "RoomRunPickerOverlay", 15000);
    const run = await waitFor(
      async () => (await stopKeys(host.page, "RoomRunPickerOverlay")).find((k) => k.startsWith("run:")),
      "the run on the shelf",
      15000,
    );
    await clickStop(host.page, run, "RoomRunPickerOverlay");
    await waitFor(
      async () => ((await activeScenes(host.page)).includes("RoomRunPickerOverlay") ? null : true),
      "the run picker closing",
      30000,
    );
    await waitFor(() => shown(host.page, /^CAMPAIGN$/i), "the campaign banner", 15000);
    // Host rules, not Strict (the room's default), so Manual adjust can end the issue.
    await clickStop(host.page, "mode:host", "RoomLobby");

    await openJoinLink(guest.page, code);
    await waitForScene(guest.page, "RoomLobby", 30000);
    await waitFor(() => shown(guest.page, /^CAMPAIGN$/i), "the guest's campaign banner", 30000);
    const seatKeys = async (page: Page): Promise<string[]> =>
      (await stopKeys(page, "RoomLobby")).filter((k) => k.startsWith("seat:"));
    const guestSeats = await waitFor(
      async () => {
        const keys = await seatKeys(guest.page);
        return keys.length >= 2 ? keys : null;
      },
      "both seats offered to the guest",
      15000,
    );
    await clickStop(guest.page, guestSeats[1]!, "RoomLobby");
    await waitFor(
      async () => {
        const keys = await seatKeys(host.page);
        return keys.length >= 1 ? keys : null;
      },
      "the host's seat controls",
      30000,
    );
    const hostSeat = (await seatKeys(host.page)).find((k) => k !== guestSeats[1]) ?? guestSeats[0]!;
    await clickStop(host.page, hostSeat, "RoomLobby");
    return { host, guest, code };
  } catch (error) {
    await guest.context.close();
    await host.context.close();
    throw error;
  }
}
async function openIssue(host: Player): Promise<void> {
  await waitFor(
    async () => ((await stopKeys(host.page, "RoomLobby")).includes("start") ? true : null),
    "the host's Start",
    30000,
  );
  await waitFor(() => shown(host.page, /open the briefing/i), "the Open the Briefing button", 30000);
  await clickStop(host.page, "start", "RoomLobby");
  await waitForScene(host.page, "CampaignBriefing", 30000);
  await answerBriefing(host.page);
  await clickStop(host.page, "open", "CampaignBriefing");
}
async function keepHands(...players: Player[]): Promise<void> {
  await waitFor(
    async () => {
      let done = true;
      for (const { page } of players) {
        const scenes = await activeScenes(page);
        if (scenes.includes("ChoiceOverlay")) {
          done = false;
          await answerChoice(page, 0);
        } else if (scenes.includes("SetupDeal")) {
          done = false;
          if ((await visibleTexts(page)).some((t) => /^keep all/i.test(t.text))) {
            await clickText(page, "Keep all", { sceneKey: "SetupDeal" });
          }
        } else if (!scenes.includes("Board")) done = false;
      }
      return done ? true : null;
    },
    "both hands kept and both boards up",
    90000,
  );
}
async function defeatVillain(host: Player, guest: Player): Promise<void> {
  const page = host.page;
  await settle(page, { quietMs: 600, maxMs: 6000 });
  let last: unknown = null;
  for (let attempt = 0; attempt < 20; attempt++) {
    for (const { page: device } of [host, guest]) {
      if ((await activeScenes(device)).includes("ChoiceOverlay")) {
        await answerChoice(device, 0).catch(() => settle(device, { quietMs: 500, maxMs: 3000 }));
      }
    }
    const step = await page.evaluate(async () => {
      const { appSession } = (await import("/src/session.ts")) as unknown as {
        appSession: () => {
          store: {
            state: { game?: { outcome?: unknown; activeVillainId?: string } | null; error?: string | null };
            dispatch(command: unknown): Promise<unknown> | unknown;
          };
        };
      };
      const { store } = appSession();
      if (store.state.game?.outcome) return { done: true };
      const villain = store.state.game?.activeVillainId;
      const result = await store.dispatch({
        type: "adjust",
        playerId: "p1",
        adjustment: { kind: "damage", instanceId: villain, amount: 40 },
      });
      return { done: !!store.state.game?.outcome, villain, result, error: store.state.error ?? null };
    });
    if (step.done) return;
    last = step;
    await settle(page, { quietMs: 300, maxMs: 2000 });
  }
  throw new Error(`the villain was not defeated by adjustments: ${JSON.stringify(last)}`);
}

/** Walks the host's Aftermath with its forward control (and the first answer of any question) until it leaves for the lobby. */
async function finishAftermath(page: Page): Promise<void> {
  let lastSig = "";
  let repeats = 0;
  for (let step = 0; step < 150; step++) {
    const scenes = await activeScenes(page);
    if (!scenes.includes("CampaignAftermath")) return;
    const keys = await stopKeys(page, "CampaignAftermath");
    const sig = keys.join("|");
    repeats = sig === lastSig ? repeats + 1 : 0;
    lastSig = sig;
    if (repeats > 40) throw new Error(`the Aftermath is stuck, controls: ${sig}`);
    const pick =
      ["next", "next-issue", "continue", "done", "commit", "cta", "open"].find((k) => keys.includes(k)) ??
      keys.find((k) => k.startsWith("pick:") || k.startsWith("option:") || k.startsWith("choice:"));
    if (pick) await clickStop(page, pick, "CampaignAftermath");
    await settle(page, { quietMs: 400, maxMs: 3000 });
  }
  throw new Error("the Aftermath never left for the room");
}

const bannerNext = async (page: Page): Promise<string | null> =>
  (await visibleTexts(page)).find((t) => t.text.startsWith("Next: "))?.text ?? null;

/**
 * Plays issue 1 to the Aftermath: the host wins, continues to the Aftermath, and the guest leaves its finished game for the room
 * lobby, which opens the Between scenarios page. Returns with the guest on that page.
 */
async function toBetweenPage({ host, guest }: Room): Promise<void> {
  await openIssue(host);
  await keepHands(host, guest);
  await defeatVillain(host, guest);
  await waitForScene(host.page, "GameOver", 60000);
  await settle(host.page, { quietMs: 800, maxMs: 5000 });
  await clickText(host.page, "Continue the campaign", { sceneKey: "GameOver" });
  await waitForScene(host.page, "CampaignAftermath", 60000);

  // The guest's own screen is still the finished game's; the room's lobby is where the between steps open for it.
  await waitForScene(guest.page, "GameOver", 60000);
  await settle(guest.page, { quietMs: 800, maxMs: 5000 });
  await clickText(guest.page, "Back to the room", { sceneKey: "GameOver" });
  await waitForScene(guest.page, "CampaignBetween", 60000);
  await settle(guest.page, { quietMs: 500, maxMs: 4000 });
}

/** The host's column for the guest's hero is waiting on it, by name. */
const hostWaitsForGuest = (host: Player): Promise<true | null> =>
  shown(host.page, new RegExp(`^Waiting for ${GUEST_NAME}$`));

/**
 * The host answers its own hero's question first (seats are asked in order: Sinister Motives' S.H.I.E.L.D. Tech is dealt one
 * player at a time): the guest's question opens once it has. Returns with the guest's page showing the options for its hero.
 */
async function hostAnswersFirst({ host, guest }: Room): Promise<void> {
  const mine = await waitFor(
    async () => (await stopKeys(host.page, "CampaignAftermath")).find((k) => k.startsWith("pick:1:")),
    "an option for the host's own hero",
    30000,
  );
  await clickStop(host.page, mine, "CampaignAftermath");
  await clickStop(host.page, "commit", "CampaignAftermath");
  await waitFor(
    async () => ((await stopKeys(guest.page, "CampaignBetween")).some((k) => k.startsWith("pick:")) ? true : null),
    "the guest's question opening",
    30000,
  );
}

test("the guest answers its hero's question on the Between scenarios page, the host's Aftermath moves on, and the next issue deals", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(600_000);
  const room = await openCampaignRoom(browser, baseURL!);
  const { host, guest } = room;
  try {
    await toBetweenPage(room);

    // The host's Aftermath: its own hero is its to answer, the guest's hero waits for the guest.
    await waitFor(() => hostWaitsForGuest(host), "the host's column saying Waiting for the guest", 30000);
    await waitFor(() => shown(host.page, /^Yours to answer$/), "the host's own hero as yours to answer", 15000);
    // The guest's page already shows the host's question, read-only: no control to pick with until it is the guest's turn.
    await waitFor(() => shown(guest.page, /^Between scenarios$/i), "the Between scenarios title", 15000);
    expect((await stopKeys(guest.page, "CampaignBetween")).some((k) => k.startsWith("pick:"))).toBe(false);

    await hostAnswersFirst(room);

    // The guest's page: the question for its hero, with options to pick and a Confirm, and its deck controls.
    const keys = await stopKeys(guest.page, "CampaignBetween");
    const pickKey = keys.find((k) => k.startsWith("pick:"))!;
    // Each edit stop names its seat (a guest may hold several): edit:<seat>:deck.
    expect(keys.some((k) => /^edit:[^:]+:deck$/.test(k))).toBe(true);
    // A reward the run offers can be taken out of the deck and put back (S.H.I.E.L.D. Tech is not an optional reward).
    const reward = keys.find((k) => k.startsWith("reward:"));
    if (reward) {
      await clickStop(guest.page, reward, "CampaignBetween");
      await settle(guest.page, { quietMs: 500, maxMs: 4000 });
      await clickStop(guest.page, reward, "CampaignBetween");
      await settle(guest.page, { quietMs: 500, maxMs: 4000 });
    }

    await clickStop(guest.page, pickKey, "CampaignBetween");
    const confirmKey = await waitFor(
      async () => (await stopKeys(guest.page, "CampaignBetween")).find((k) => k.startsWith("confirm:")),
      "Confirm once an option is picked",
      15000,
    );
    await clickStop(guest.page, confirmKey, "CampaignBetween");

    // The host's column no longer waits: the answer went through the host's own fold.
    await waitFor(
      async () => ((await hostWaitsForGuest(host)) ? null : true),
      "the host's column no longer waiting for the guest",
      30000,
    );
    await finishAftermath(host.page);

    // The host is back in the room lobby with the next issue named, and the guest's page has gone to the lobby with the same.
    await waitForScene(host.page, "RoomLobby", 60000);
    const next = await waitFor(() => bannerNext(host.page), "the next issue named in the host's lobby", 60000);
    await waitForScene(guest.page, "RoomLobby", 60000);
    await waitFor(
      async () => ((await bannerNext(guest.page)) === next ? true : null),
      "the same next issue in the guest's lobby",
      60000,
    );

    // The next issue opens in the same room: both devices reach its deal.
    await openIssue(host);
    await waitFor(() => dealt(host.page), "the host's second deal", 90000);
    await waitFor(() => dealt(guest.page), "the guest's second deal", 90000);
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});

test("a guest who goes away during its hero's question: the host answers for the hero and the fold continues", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(600_000);
  const room = await openCampaignRoom(browser, baseURL!);
  const { host, guest } = room;
  try {
    await toBetweenPage(room);
    await waitFor(() => hostWaitsForGuest(host), "the host's column saying Waiting for the guest", 30000);
    await hostAnswersFirst(room);

    // The guest drops with its question open: the host's column says so and offers to answer for the hero. Chromium keeps an
    // established socket open under emulated offline (the room still listed the guest as connected after three minutes), so the
    // drop is the tab going away, which closes the socket as a lost connection does.
    await guest.context.setOffline(true);
    await guest.page.close();
    await waitFor(
      async () => {
        // The host window is not the one in front: it redraws when a frame is taken of it (a tiny screenshot).
        await host.page.screenshot({ clip: { x: 0, y: 0, width: 2, height: 2 } });
        return shown(host.page, new RegExp(`${GUEST_NAME} is away`, "i"));
      },
      "the host's column: the guest is away",
      90000,
    );
    const answerFor = await waitFor(
      async () => (await stopKeys(host.page, "CampaignAftermath")).find((k) => /^room-answer:\d+$/.test(k)),
      "Answer for the away hero",
      30000,
    );
    await waitFor(() => shown(host.page, /Answer for Captain Marvel/i), "the Answer for button", 15000);
    await clickStop(host.page, answerFor, "CampaignAftermath");
    await waitFor(() => shown(host.page, /Pick Captain Marvel.s answer below/i), "the host answering for her", 15000);

    // The host picks for her and confirms; the fold goes on and leaves for the room.
    const pickKey = await waitFor(
      async () => (await stopKeys(host.page, "CampaignAftermath")).find((k) => k.startsWith("pick:2:")),
      "an option for the away hero",
      15000,
    );
    await clickStop(host.page, pickKey, "CampaignAftermath");
    await clickStop(host.page, "commit", "CampaignAftermath");
    // The fold takes a moment, and its Commit stays up until then: the walk below must not read it as the next step.
    await waitFor(
      async () => !(await stopKeys(host.page, "CampaignAftermath")).includes("commit"),
      "the committed question to close",
      30000,
    );
    await finishAftermath(host.page);
    await waitForScene(host.page, "RoomLobby", 60000);
    const next = await waitFor(() => bannerNext(host.page), "the next issue named in the host's lobby", 60000);

    // The guest comes back by the room's link after the host moved on: it lands in the room lobby with its hero and the same
    // next issue named, not on the finished step.
    await guest.context.setOffline(false);
    const back = await guest.context.newPage();
    await installWave6Helpers(back);
    await quietGuide(back);
    await openJoinLink(back, room.code);
    await waitForScene(back, "RoomLobby", 90000);
    await waitFor(
      async () => ((await bannerNext(back)) === next ? true : null),
      "the same next issue in the returning guest's lobby",
      60000,
    );
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});
