import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { activeScenes, clickText, settle, waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, routeStops, screens, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { answerChoice, quietGuide } from "./wave6-helpers-b.js";
import { openJoinLink, test, type RoomServer } from "./live-room-helpers.js";

/**
 * Online campaigns, phase 3 (#1391, docs/online-campaigns.md section 6, task 9): a table that closes can be opened again from
 * a guest's copy, and a host whose copy is behind is told to hand the table over.
 *
 * Both cases play issue 1 of a fresh Shadowland run (Daredevil and Echo, the `?screen=shadowland-dossier&fresh=1` dev jump) in a
 * real room, as `online-campaign.spec.ts` does: the host holds hero 1, the guest hero 2, the host wins by Manual adjust and walks
 * the Aftermath, the guest answers its own question on the Between scenarios page. The guest's device keeps the table's copy of
 * the run in IndexedDB (`mc-campaigns`, a row marked `online.role = "copy"`), read here straight off the page.
 *
 * 1. The room closes. The guest opens the Saga, Online copies, Open (the read-only Dossier), Continue online: its copy is
 *    promoted to its own run and a new room is bound to it. The original host joins by the code, takes hero 1 back, and the next
 *    issue starts in the new room.
 * 2. The host's own copy is put back to what it was before the issue (the row is written back to IndexedDB, the one test-only
 *    liberty: a host whose device lost the issue), the host opens a new table with it and the guest joins holding the newer
 *    copy: the host's Start is blocked and the Resume panel says the guest should host.
 *
 * Two real contexts per case; desktop only, as the other online campaign specs. Written for the local gate; not CI.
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

/** `shown` on a window that is not in front: it redraws when a frame is taken of it (a tiny screenshot), as online-campaign-between.spec.ts does. */
const shownLive = async (page: Page, pattern: RegExp): Promise<true | null> => {
  await page.screenshot({ clip: { x: 0, y: 0, width: 2, height: 2 } });
  return shown(page, pattern);
};

const stopKeys = async (page: Page, scene: string): Promise<string[]> =>
  (await routeStops(page, scene))?.stops.map((s) => s.key) ?? [];

const seatKeys = async (page: Page): Promise<string[]> =>
  (await stopKeys(page, "RoomLobby")).filter((k) => k.startsWith("seat:"));

/** The code the lobby shows ("ABC DEF"), without its space. */
async function lobbyCode(page: Page): Promise<string> {
  const text = await waitFor(
    async () => (await visibleTexts(page)).find((t) => /^[A-Z0-9]{3} [A-Z0-9]{3}$/.test(t.text.trim()))?.text,
    "the room code in the lobby",
    30000,
  );
  return text.replace(/\s/g, "");
}

/** A campaign row as `mc-campaigns` keeps it, as far as this spec reads it. */
interface Row {
  readonly id: string;
  readonly status?: string;
  readonly recordSchema: number;
  readonly line?: { readonly rev: number; readonly writeId: string };
  readonly online?: { readonly role: string; readonly runId: string; readonly stamp?: { readonly rev: number } };
  readonly [key: string]: unknown;
}

/** Every row of the device's campaign store, read through the page (empty when the app never opened the database). */
function rowsOf(page: Page): Promise<Row[]> {
  return page.evaluate(async () => {
    const known = await indexedDB.databases();
    if (!known.some((d) => d.name === "mc-campaigns")) return [];
    return new Promise<Row[]>((resolve, reject) => {
      const open = indexedDB.open("mc-campaigns");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains("campaigns")) {
          db.close();
          resolve([]);
          return;
        }
        const request = db.transaction("campaigns", "readonly").objectStore("campaigns").getAll();
        request.onsuccess = () => {
          db.close();
          resolve(request.result as Row[]);
        };
        request.onerror = () => {
          db.close();
          reject(request.error);
        };
      };
    });
  });
}

/** Writes `row` back as it was (the whole row, token and line included): a device whose store lost what came after it. */
function writeRow(page: Page, row: Row): Promise<void> {
  return page.evaluate(
    (saved) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("mc-campaigns");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const transaction = db.transaction("campaigns", "readwrite");
          transaction.objectStore("campaigns").put(saved);
          transaction.oncomplete = () => {
            db.close();
            resolve();
          };
          transaction.onerror = () => reject(transaction.error);
        };
      }),
    row,
  );
}

const describeRows = (rows: readonly Row[]): string =>
  JSON.stringify(
    rows.map((r) => ({
      id: r.id,
      schema: r.recordSchema,
      role: r.online?.role,
      line: r.line?.rev,
      stamp: r.online?.stamp?.rev,
    })),
  );

/** The device's own run (a row with no online mark): the one the host's jump seeded. */
async function ownRun(page: Page): Promise<Row> {
  return waitFor(
    async () => (await rowsOf(page)).find((r) => r.online?.role !== "copy") ?? null,
    "the device's own campaign run in storage",
    15000,
  );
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

/** One step of the guest's Between scenarios page: Confirm when offered, else an option, else "Keep none". */
async function answerAsGuest(page: Page): Promise<void> {
  if (!(await activeScenes(page)).includes("CampaignBetween")) return;
  const keys = await stopKeys(page, "CampaignBetween");
  const key =
    keys.find((k) => k.startsWith("confirm:")) ??
    keys.find((k) => k.startsWith("pick:")) ??
    keys.find((k) => k.startsWith("decline:"));
  if (key) await clickStop(page, key, "CampaignBetween");
}

/** Walks the host's Aftermath until it leaves for the lobby, answering the guest's own questions as they open. */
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

/** Host, Campaign mode, the run on the shelf, Host rules (so Manual adjust can end the issue). Returns the room's code. */
async function hostRoomWithRun(host: Player): Promise<string> {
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
  await clickStop(host.page, "mode:host", "RoomLobby");
  return code;
}

interface Room {
  readonly host: Player;
  readonly guest: Player;
  readonly code: string;
}

/** The host's fresh Shadowland run in a room: the guest joined and on hero 2, the host on hero 1. */
async function openCampaignRoom(browser: Browser, baseURL: string): Promise<Room> {
  const host = await newPlayer(browser, baseURL, HOST_NAME);
  const guest = await newPlayer(browser, baseURL, GUEST_NAME);
  try {
    await host.page.goto("/?screen=shadowland-dossier&fresh=1");
    await waitForScene(host.page, "CampaignBriefing", 60000);
    await settle(host.page);
    const code = await hostRoomWithRun(host);
    await waitFor(() => shown(host.page, /Daredevil/i), "the first hero seat", 15000);
    await waitFor(() => shown(host.page, /Echo/i), "the second hero seat", 15000);

    await openJoinLink(guest.page, code);
    await waitForScene(guest.page, "RoomLobby", 30000);
    await waitFor(() => shown(guest.page, /^CAMPAIGN$/i), "the guest's campaign banner", 30000);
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
      async () => ((await seatKeys(host.page)).length >= 1 ? true : null),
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

/**
 * Plays issue 1 to the end of the Aftermath: the host wins and folds it, the guest answers its question, both lobbies name the
 * next issue, and the guest's device holds a copy of the run as old as the host's. Returns the next issue's banner line.
 */
async function finishIssueOne({ host, guest }: Room): Promise<string> {
  await openIssue(host);
  await keepHands(host, guest);
  await defeatVillain(host, guest);
  await waitForScene(host.page, "GameOver", 60000);
  await settle(host.page, { quietMs: 800, maxMs: 5000 });
  await clickText(host.page, "Continue the campaign", { sceneKey: "GameOver" });
  await waitForScene(host.page, "CampaignAftermath", 60000);
  await waitForScene(guest.page, "GameOver", 60000);
  await settle(guest.page, { quietMs: 800, maxMs: 5000 });
  await clickText(guest.page, "Back to the room", { sceneKey: "GameOver" });
  await waitForScene(guest.page, "CampaignBetween", 60000);
  await finishAftermath(host.page, guest.page);
  await waitForScene(host.page, "RoomLobby", 60000);
  const next = await waitFor(() => bannerNext(host.page), "the next issue named in the host's lobby", 60000);
  await waitForScene(guest.page, "RoomLobby", 60000);
  await waitFor(
    async () => ((await bannerNext(guest.page)) === next ? true : null),
    "the same next issue in the guest's lobby",
    60000,
  );
  return next;
}

/**
 * The guest's device holds the table's copy of the run, as far along as the host's own run: a row marked as a copy (its
 * `recordSchema` one above a run's) whose stamp reached the host's line. Returns the copy row.
 */
async function guestHoldsCopy(room: Room): Promise<Row> {
  const hostRun = await ownRun(room.host.page);
  return waitFor(
    async () => {
      const rows = await rowsOf(room.guest.page);
      const copy = rows.find((r) => r.online?.role === "copy" && r.id === hostRun.id);
      return copy && (copy.online?.stamp?.rev ?? 0) >= (hostRun.line?.rev ?? 0) ? copy : null;
    },
    `the guest's device holding a copy of the run (host line ${hostRun.line?.rev}); the guest's rows are ${describeRows(
      await rowsOf(room.guest.page),
    )}`,
    60000,
  );
}

/** Closes the room the way its end rule does, and puts both devices back on a plain screen. */
async function closeRoom(server: RoomServer, ...players: Player[]): Promise<void> {
  await server.room()!.shutdown("ended");
  for (const { page } of players) {
    await page.goto("/?screen=title");
    await settle(page, { quietMs: 500, maxMs: 4000 });
  }
}

test("the guest keeps a copy, opens a room from it after the table closes, and the host takes its hero back", async ({
  browser,
  baseURL,
  room: server,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(900_000);
  const room = await openCampaignRoom(browser, baseURL!);
  const { host, guest } = room;
  try {
    const next = await finishIssueOne(room);
    const copy = await guestHoldsCopy(room);
    expect(copy.recordSchema).toBeGreaterThan((await ownRun(host.page)).recordSchema);
    // The guest holds the run as a copy only: no row of its own for it.
    expect((await rowsOf(guest.page)).filter((r) => r.online?.role !== "copy")).toEqual([]);

    await closeRoom(server, host, guest);

    // The guest's Saga lists the copy under Online copies; Open is its read-only Dossier, and Continue online opens a room from it.
    await guest.page.goto("/?screen=saga");
    await waitForScene(guest.page, "CampaignSaga", 30000);
    // The shelf sits below the volumes (off screen): clickStop scrolls it into view.
    await clickStop(guest.page, `copy:${copy.id}`, "CampaignSaga");
    await waitForScene(guest.page, "CampaignDossier", 30000);
    expect(await stopKeys(guest.page, "CampaignDossier")).not.toContain("edit-deck");
    await clickStop(guest.page, "continue-online", "CampaignDossier");
    await waitForScene(guest.page, "RoomLobby", 60000);
    const code = await lobbyCode(guest.page);
    await waitFor(() => shown(guest.page, /^CAMPAIGN$/i), "the new room's campaign banner", 30000);
    await waitFor(
      async () => ((await bannerNext(guest.page)) === next ? true : null),
      "the same next issue named in the new room",
      30000,
    );

    // The copy became the guest's own run when the room bound it, and is no longer a read-only row.
    const promoted = await waitFor(
      async () => (await rowsOf(guest.page)).find((r) => r.id === copy.id && r.online?.role !== "copy") ?? null,
      "the copy promoted to the guest's own run",
      30000,
    );
    expect(promoted.recordSchema).toBe((await ownRun(host.page)).recordSchema);
    // Host rules, so the next issue can be played through with the shortcuts if a later step needs them.
    await clickStop(guest.page, "mode:host", "RoomLobby");

    // The original host joins the new room by its code and takes hero 1 back; the new host holds hero 2.
    await openJoinLink(host.page, code);
    await waitForScene(host.page, "RoomLobby", 30000);
    await waitFor(() => shown(host.page, /^CAMPAIGN$/i), "the returning host's campaign banner", 30000);
    const hostSeats = await waitFor(
      async () => {
        const keys = await seatKeys(host.page);
        return keys.length >= 2 ? keys : null;
      },
      "both seats offered to the returning host",
      30000,
    );
    await clickStop(host.page, hostSeats[0]!, "RoomLobby");
    await waitFor(
      async () => ((await seatKeys(guest.page)).length >= 1 ? true : null),
      "the new host's seat controls",
      30000,
    );
    const guestSeat = (await seatKeys(guest.page)).find((k) => k !== hostSeats[0]) ?? hostSeats[1]!;
    await clickStop(guest.page, guestSeat, "RoomLobby");

    // Nothing blocks Start: both copies are on the same line. The new host opens the next issue and both devices deal.
    await waitFor(
      async () => ((await shown(guest.page, /Start is blocked/i)) ? null : true),
      "no Start block on the new host",
      15000,
    );
    await openIssue(guest);
    await keepHands(guest, host);
    await waitFor(() => dealt(guest.page), "the new host's deal", 90000);
    await waitFor(() => dealt(host.page), "the returning host's deal", 90000);
    await waitFor(() => shown(host.page, /Daredevil/i), "Daredevil on the returning host's table", 30000);
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});

test("the host's copy is older than the guest's: Start is blocked and the lobby says the guest should host", async ({
  browser,
  baseURL,
  room: server,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(900_000);
  const room = await openCampaignRoom(browser, baseURL!);
  const { host, guest } = room;
  try {
    // What the host's device held before the issue was played: written back after the table closes.
    const before = await ownRun(host.page);
    await finishIssueOne(room);
    const copy = await guestHoldsCopy(room);
    expect(copy.online?.stamp?.rev ?? 0).toBeGreaterThan(before.line?.rev ?? 0);
    await closeRoom(server, host, guest);
    await writeRow(host.page, before);
    const restored = await ownRun(host.page);
    expect(restored.line?.rev).toBe(before.line?.rev);

    // The host opens a new table from its own (older) run; the guest joins holding the newer copy.
    const code = await hostRoomWithRun(host);
    await openJoinLink(guest.page, code);
    await waitForScene(guest.page, "RoomLobby", 30000);
    await waitFor(() => shown(guest.page, /^CAMPAIGN$/i), "the guest's campaign banner", 30000);

    // The host's Resume panel and its footer both say Start is blocked, and who has the newer copy.
    await waitFor(() => shownLive(host.page, /^Start is blocked$/i), "the Resume panel's blocked heading", 60000);
    await waitFor(
      () => shownLive(host.page, new RegExp(`${GUEST_NAME}.s copy is newer than yours`)),
      "the panel naming the newer copy",
      15000,
    );
    await waitFor(
      () => shownLive(host.page, new RegExp(`Your copy is older than ${GUEST_NAME}.s`)),
      "the panel saying the host's copy is older",
      15000,
    );
    await waitFor(
      () => shownLive(host.page, new RegExp(`Hand the table to ${GUEST_NAME}`)),
      "the panel saying the guest should host",
      15000,
    );
    await waitFor(
      () => shownLive(host.page, /Start is blocked: a player.s copy/i),
      "the footer's blocked words",
      15000,
    );

    // Pressing Start does not open the Briefing, and the guest's copy was left as it was (not replaced by the older table's).
    await clickStop(host.page, "start", "RoomLobby");
    await settle(host.page, { quietMs: 800, maxMs: 4000 });
    expect(await activeScenes(host.page)).not.toContain("CampaignBriefing");
    expect(await activeScenes(host.page)).toContain("RoomLobby");
    const kept = (await rowsOf(guest.page)).find((r) => r.id === copy.id);
    expect(kept?.online?.role).toBe("copy");
    expect(kept?.online?.stamp?.rev).toBe(copy.online?.stamp?.rev);
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});

/**
 * Issue #1568: the host leaves Game over by Back to title instead of Continue the campaign (so the win is not folded yet), then
 * opens a room for the run again. The run picker and the host's and the guest's lobbies say the win waits to be recorded rather
 * than naming the played issue as next, and Open the Briefing records it: the Aftermath, then the next issue for the host and the new guest.
 */
test("a win the host left by Back to title is shown as not recorded yet and is recorded when the room opens the run", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(900_000);
  const room = await openCampaignRoom(browser, baseURL!);
  const { host, guest } = room;
  const second = await newPlayer(browser, baseURL!, "Second");
  try {
    const before = await ownRun(host.page);
    await openIssue(host);
    await keepHands(host, guest);
    await defeatVillain(host, guest);
    await waitForScene(host.page, "GameOver", 60000);
    await settle(host.page, { quietMs: 800, maxMs: 5000 });
    // The host leaves by the title button: the room closes and nothing is folded.
    await clickText(host.page, "Back to title", { sceneKey: "GameOver" });
    await waitForScene(host.page, "Title", 60000);
    expect((await ownRun(host.page)).line?.rev).toBe(before.line?.rev);
    await guest.context.close();

    // A new room for the run: the picker row says the win is not recorded yet.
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
    await waitFor(
      () => shown(host.page, /Scenario 1 of \d+ · Win not recorded yet/),
      "the picker's not recorded line",
      15000,
    );
    const dir = process.env.E2E_SHOT_DIR;
    if (dir) await host.page.screenshot({ path: `${dir}/online-campaign-1568-picker.png` });
    const run = (await stopKeys(host.page, "RoomRunPickerOverlay")).find((k) => k.startsWith("run:"))!;
    await clickStop(host.page, run, "RoomRunPickerOverlay");
    await waitFor(
      async () => ((await activeScenes(host.page)).includes("RoomRunPickerOverlay") ? null : true),
      "the run picker closing",
      30000,
    );
    await clickStop(host.page, "mode:host", "RoomLobby");

    // The host's lobby names the win to record, not the played issue as next.
    await waitFor(
      () => shownLive(host.page, /^Won: .+\. Open the Briefing to record the win\.$/),
      "the lobby's win to record",
      30000,
    );
    expect(await bannerNext(host.page)).toBeNull();
    if (dir) await host.page.screenshot({ path: `${dir}/online-campaign-1568-lobby.png` });

    // A new guest takes hero 2, the host hero 1, and Open the Briefing records the win.
    await openJoinLink(second.page, code);
    await waitForScene(second.page, "RoomLobby", 30000);
    await waitFor(() => shown(second.page, /^CAMPAIGN$/i), "the guest's campaign banner", 30000);
    // The guest's lobby says it too: the room's summary carries the result to record.
    await waitFor(
      () => shownLive(second.page, /^Won: .+\. The host records the win when they open the Briefing\.$/),
      "the guest's win to record",
      30000,
    );
    expect(await bannerNext(second.page)).toBeNull();
    if (dir) await second.page.screenshot({ path: `${dir}/online-campaign-1568-guest-lobby.png` });
    const seats = await waitFor(
      async () => {
        const keys = await seatKeys(second.page);
        return keys.length >= 2 ? keys : null;
      },
      "both seats offered to the guest",
      15000,
    );
    await clickStop(second.page, seats[1]!, "RoomLobby");
    await waitFor(
      async () => ((await seatKeys(host.page)).length >= 1 ? true : null),
      "the host's seat controls",
      30000,
    );
    const hostSeat = (await seatKeys(host.page)).find((k) => k !== seats[1]) ?? seats[0]!;
    await clickStop(host.page, hostSeat, "RoomLobby");
    await waitFor(
      async () => ((await stopKeys(host.page, "RoomLobby")).includes("start") ? true : null),
      "the host's Start",
      30000,
    );
    await clickStop(host.page, "start", "RoomLobby");
    await waitForScene(host.page, "CampaignAftermath", 60000);
    expect(await screens(host.page)).not.toContain("CampaignBriefing");
    await finishAftermath(host.page, second.page);
    await waitForScene(host.page, "RoomLobby", 60000);

    // Folded: the run moved on, both lobbies name the next issue, and the guest holds the new copy.
    const next = await waitFor(() => bannerNext(host.page), "the next issue named in the host's lobby", 60000);
    expect((await ownRun(host.page)).line?.rev ?? 0).toBeGreaterThan(before.line?.rev ?? 0);
    await waitFor(
      async () => ((await bannerNext(second.page)) === next ? true : null),
      "the same next issue in the guest's lobby",
      60000,
    );
    expect(await shown(host.page, /Open the Briefing to record/)).toBeNull();
    expect(await shown(second.page, /^Won: /)).toBeNull();
  } finally {
    await second.context.close();
    await guest.context.close().catch(() => undefined);
    await host.context.close();
  }
});
