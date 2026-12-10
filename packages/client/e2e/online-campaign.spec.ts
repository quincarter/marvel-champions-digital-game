import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { activeScenes, clickText, settle, waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, routeStops, screens, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { answerChoice, quietGuide } from "./wave6-helpers-b.js";
import { openJoinLink, test } from "./live-room-helpers.js";

/**
 * Online campaigns (#1391, docs/online-campaigns.md phase 1): the host brings one of its campaign runs (Shadowland, Daredevil
 * and Echo, seeded by the `?screen=shadowland-dossier&fresh=1` dev jump) into a room, picks Campaign in the game mode picker and
 * the run in the run picker. The lobby shows the run's banner and its heroes as the seats, with no deck buttons (decks are the
 * run's). Each player takes a hero, the host opens the Briefing for the room and its Open starts the issue: both devices reach
 * the deal for it. A guest then reads the campaign log from the host's copy, read-only.
 *
 * The room is a real one (`live-room-helpers.ts`), the guest a second browser context. Written for the local gate; not CI.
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

/** The code the lobby shows ("ABC DEF"), without its space. */
async function lobbyCode(page: Page): Promise<string> {
  const text = await waitFor(
    async () => (await visibleTexts(page)).find((t) => /^[A-Z0-9]{3} [A-Z0-9]{3}$/.test(t.text.trim()))?.text,
    "the room code in the lobby",
    30000,
  );
  return text.replace(/\s/g, "");
}

/** Answers the Briefing's calls with the first legal option until Open is offered. */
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
    if (!pick) throw new Error(`the Briefing asks something with no answerable control: ${sig}`);
    await clickStop(page, pick, "CampaignBriefing");
    await settle(page);
  }
  throw new Error("the Briefing never offered Open");
}

/** Either side of the deal: the Setup deal screen or the board (a seat that already kept its hand). */
const dealt = async (page: Page): Promise<true | null> => {
  const scenes = await activeScenes(page);
  return scenes.includes("SetupDeal") || scenes.includes("Board") ? true : null;
};

interface Room {
  readonly host: Player;
  readonly guest: Player;
  readonly code: string;
}

/**
 * The host's fresh run (Shadowland, never composed: no attempt yet) in a room: Campaign mode, the run, the guest joined, the
 * guest on hero 2, the host on hero 1. Both lobbies show the run's banner and seats; the guest has read the log.
 */
async function openCampaignRoom(browser: Browser, baseURL: string, jump = "shadowland-dossier&fresh=1"): Promise<Room> {
  const host = await newPlayer(browser, baseURL, HOST_NAME);
  const guest = await newPlayer(browser, baseURL, GUEST_NAME);
  try {
    await host.page.goto(`/?screen=${jump}`);
    await waitForScene(host.page, "CampaignBriefing", 60000);
    await settle(host.page);

    // Host a room, then Change game mode > Campaign > Play > the run.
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

    // The host's lobby: the run's banner, its two heroes as seats, and no deck button (the decks are the run's).
    await waitFor(() => shown(host.page, /^CAMPAIGN$/i), "the campaign banner", 15000);
    await waitFor(() => shown(host.page, /Daredevil/i), "the first hero seat", 15000);
    await waitFor(() => shown(host.page, /Echo/i), "the second hero seat", 15000);
    expect((await stopKeys(host.page, "RoomLobby")).filter((k) => k.startsWith("deck:"))).toEqual([]);

    // Host rules, not Strict (the room's default), so the play-through below can use Manual adjust to end the issue.
    await clickStop(host.page, "mode:host", "RoomLobby");

    // The guest joins by the room's link and sees the same.
    await openJoinLink(guest.page, code);
    await waitForScene(guest.page, "RoomLobby", 30000);
    await waitFor(() => shown(guest.page, /^CAMPAIGN$/i), "the guest's campaign banner", 30000);
    await waitFor(() => shown(guest.page, /Daredevil/i), "hero 1 in the guest's lobby", 15000);
    await waitFor(() => shown(guest.page, /Echo/i), "hero 2 in the guest's lobby", 15000);
    expect((await stopKeys(guest.page, "RoomLobby")).filter((k) => k.startsWith("deck:"))).toEqual([]);

    // The guest takes hero 2 and the host hero 1.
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

    // The guest reads the campaign log from the host's copy: the Dossier, read-only (no Edit), and Back returns to the room.
    await clickStop(guest.page, "campaign-log", "RoomLobby");
    await waitForScene(guest.page, "CampaignDossier", 30000);
    await waitFor(() => shown(guest.page, /^◂ Room$/), "the log's way back to the room", 15000);
    expect(await stopKeys(guest.page, "CampaignDossier")).not.toContain("edit");
    await clickStop(guest.page, "back", "CampaignDossier");
    await waitForScene(guest.page, "RoomLobby", 30000);
    return { host, guest, code };
  } catch (error) {
    await guest.context.close();
    await host.context.close();
    throw error;
  }
}

/** The host presses Open the Briefing, answers it and presses Open: the issue starts in the room. */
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

/** Keeps the opening hand on every device that is on the deal screen, until each is on the board. */
async function keepHands(...players: Player[]): Promise<void> {
  await waitFor(
    async () => {
      let done = true;
      for (const { page } of players) {
        const scenes = await activeScenes(page);
        // The issue's setup may ask the seat something first (a setup card to look at): answered as a player would.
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

/** Defeats the villain the way Manual adjust does (damage on the villain, until the game has an outcome). */
async function defeatVillain(host: Player, guest: Player): Promise<void> {
  const page = host.page;
  await settle(page, { quietMs: 600, maxMs: 6000 });
  let last: unknown = null;
  for (let attempt = 0; attempt < 20; attempt++) {
    // A decision the table is still waiting on (a seat's setup or first-turn question) is answered first.
    for (const { page: device } of [host, guest]) {
      if ((await activeScenes(device)).includes("ChoiceOverlay")) {
        // A team-up splash can still be over the sheet for a moment: a press that misses is tried again next round.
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

test("a room plays a campaign run: Campaign mode, the run's heroes as seats, the Briefing for the room, the guest reads the log", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(300_000);
  const { host, guest } = await openCampaignRoom(browser, baseURL!);
  try {
    await openIssue(host);
    // Both devices reach the deal for the issue; the guest's seat plays hero 2 (its hand is dealt for that seat).
    await waitFor(() => dealt(host.page), "the host's deal", 90000);
    await waitFor(() => dealt(guest.page), "the guest's deal", 90000);
    await waitFor(() => shown(guest.page, /Echo/i), "Echo on the guest's table", 30000);
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});

/**
 * One step of the guest's Between scenarios page (phase 2: a held hero's question is the guest's own to answer, the host's
 * Aftermath waits for it): Confirm when offered, else an option, else "Keep none".
 */
async function answerAsGuest(page: Page): Promise<void> {
  if (!(await activeScenes(page)).includes("CampaignBetween")) return;
  const keys = await stopKeys(page, "CampaignBetween");
  const key =
    keys.find((k) => k.startsWith("confirm:")) ??
    keys.find((k) => k.startsWith("pick:")) ??
    keys.find((k) => k.startsWith("decline:"));
  if (key) await clickStop(page, key, "CampaignBetween");
}

/**
 * Walks the host's Aftermath with its forward control (and the first answer of any question) until it leaves for the lobby,
 * answering the guest's own questions on its Between scenarios page as they open.
 */
async function finishAftermath(page: Page, guest: Page): Promise<void> {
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
      ["next", "continue", "done", "commit", "cta", "open"].find((k) => keys.includes(k)) ??
      keys.find((k) => k.startsWith("pick:") || k.startsWith("option:") || k.startsWith("choice:"));
    if (pick) await clickStop(page, pick, "CampaignAftermath");
    await answerAsGuest(guest);
    await settle(page, { quietMs: 400, maxMs: 3000 });
  }
  throw new Error("the Aftermath never left for the room");
}

const bannerNext = async (page: Page): Promise<string | null> =>
  (await visibleTexts(page)).find((t) => t.text.startsWith("Next: "))?.text ?? null;

test("a won issue folds on the host, the room lobby names the next issue, the guest's log is newer, and the next issue deals", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(480_000);
  const { host, guest } = await openCampaignRoom(browser, baseURL!);
  try {
    // The fresh run has no composed issue: Open the Briefing composes it and starts it in the room.
    await openIssue(host);
    await keepHands(host, guest);
    await defeatVillain(host, guest);
    await waitForScene(host.page, "GameOver", 60000);
    await settle(host.page, { quietMs: 800, maxMs: 5000 });
    await clickText(host.page, "Continue the campaign", { sceneKey: "GameOver" });
    await waitForScene(host.page, "CampaignAftermath", 60000);

    // The guest's own screen is still the finished game's; "Back to the room" opens the Between scenarios page, where its
    // hero's question is its own to answer (the host's Aftermath waits for it).
    await waitForScene(guest.page, "GameOver", 60000);
    await settle(guest.page, { quietMs: 800, maxMs: 5000 });
    await clickText(guest.page, "Back to the room", { sceneKey: "GameOver" });
    await waitForScene(guest.page, "CampaignBetween", 60000);
    await finishAftermath(host.page, guest.page);

    // The host is back in the room lobby with the next issue named.
    await waitForScene(host.page, "RoomLobby", 60000);
    const next = await waitFor(() => bannerNext(host.page), "the next issue named in the host's lobby", 60000);

    // The guest's page goes to the lobby when the steps are done, and the room hands it the newer copy: the lobby banner
    // names the same next issue.
    await waitForScene(guest.page, "RoomLobby", 60000);
    await waitFor(
      async () => ((await bannerNext(guest.page)) === next ? true : null),
      "the same next issue in the guest's lobby",
      60000,
    );
    await clickStop(guest.page, "campaign-log", "RoomLobby");
    await waitForScene(guest.page, "CampaignDossier", 30000);
    await waitFor(() => shown(guest.page, /^◂ Room$/), "the guest's read-only log", 15000);
    await clickStop(guest.page, "back", "CampaignDossier");
    await waitForScene(guest.page, "RoomLobby", 30000);

    // The next issue opens in the same room: both devices reach its deal.
    await openIssue(host);
    await waitFor(() => dealt(host.page), "the host's second deal", 90000);
    await waitFor(() => dealt(guest.page), "the guest's second deal", 60000).catch(async (error) => {
      const state = await guest.page.evaluate(async () => {
        const room = (await import("/src/platform/room.ts")) as unknown as {
          roomState(): { connection: string; started: boolean; gameOver?: boolean; mySeats: string[]; ended?: unknown };
        };
        const r = room.roomState();
        return { connection: r.connection, started: r.started, gameOver: r.gameOver, mySeats: r.mySeats };
      });
      throw new Error(
        `${(error as Error).message} guest: ${JSON.stringify(state)} ${JSON.stringify(await activeScenes(guest.page))}`,
      );
    });
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});

test("a choice-graph run (Fear No Evil) names its next issue as chosen in the Briefing, and opens it for the room", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(300_000);
  const { host, guest } = await openCampaignRoom(browser, baseURL!, "fne-briefing");
  try {
    // The run has no fixed next issue: both lobbies say it is picked in the Briefing.
    await waitFor(() => shown(host.page, /chosen in the Briefing/i), "the host's lobby: chosen in the Briefing", 30000);
    await waitFor(
      () => shown(guest.page, /chosen in the Briefing/i),
      "the guest's lobby: chosen in the Briefing",
      30000,
    );
    await openIssue(host);
    await waitFor(() => dealt(host.page), "the host's deal", 90000);
    await waitFor(() => dealt(guest.page), "the guest's deal", 90000);
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});

test("a guest who drops in the lobby comes back to the same campaign banner and log", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(300_000);
  const { host, guest } = await openCampaignRoom(browser, baseURL!);
  try {
    // The connection drops for a few seconds, then returns: the room's own reconnect restores the lobby and its copy.
    await guest.context.setOffline(true);
    await guest.page.waitForTimeout(4000);
    await guest.context.setOffline(false);
    await waitFor(() => shown(guest.page, /^CAMPAIGN$/i), "the guest's banner after the drop", 60000);
    await waitFor(
      async () => ((await stopKeys(guest.page, "RoomLobby")).includes("campaign-log") ? true : null),
      "the guest's Campaign log after the drop",
      60000,
    );

    // A refresh (a closed tab, a restart) is the same: back in the room's lobby with the banner and the log.
    await guest.page.reload();
    await waitForScene(guest.page, "RoomLobby", 60000);
    await waitFor(() => shown(guest.page, /^CAMPAIGN$/i), "the guest's banner after a reload", 60000);
    await waitFor(
      async () => ((await stopKeys(guest.page, "RoomLobby")).includes("campaign-log") ? true : null),
      "the guest's Campaign log after a reload",
      60000,
    );
    await clickStop(guest.page, "campaign-log", "RoomLobby");
    await waitForScene(guest.page, "CampaignDossier", 30000);
    // The host's lobby never lost its seat controls.
    expect(await stopKeys(host.page, "RoomLobby")).toContain("start");
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});
