import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, routeStops, screens, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";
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

test("a room plays a campaign run: Campaign mode, the run's heroes as seats, the Briefing for the room, the guest reads the log", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(300_000);
  const host = await newPlayer(browser, baseURL!, HOST_NAME);
  const guest = await newPlayer(browser, baseURL!, GUEST_NAME);
  try {
    // The host's run: seeded into this browser's storage by the dev jump (it lands on the Briefing; the room is next).
    await host.page.goto("/?screen=shadowland-dossier&fresh=1");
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

    // Start is Open the Briefing; the Briefing's Open starts the issue in the room.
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

    // Both devices reach the deal for the issue; the guest's seat plays hero 2 (its hand is dealt for that seat).
    await waitFor(() => dealt(host.page), "the host's deal", 90000);
    await waitFor(() => dealt(guest.page), "the guest's deal", 90000);
    // The guest's seat is hero 2: the deal on its device is Echo's.
    const hero = await guest.page.evaluate(async () => {
      const { appSession } = (await import("/src/session.ts")) as unknown as {
        appSession: () => { store: { state: { game: { players: { identity: { cardId: string } }[] } | null } } };
      };
      return appSession().store.state.game?.players.map((p) => p.identity.cardId) ?? [];
    });
    expect(hero.length).toBe(2);
    await waitFor(() => shown(guest.page, /Echo/i), "Echo on the guest's table", 30000);
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});
