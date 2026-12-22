import { expect, type Browser, type Page } from "@playwright/test";
import { CAMPAIGN_SEATS_KEY } from "../src/live/campaign-seat-memory.js";
import { recordKeyOf } from "../src/sync/sync-records.js";
import { deriveCredentials } from "../src/sync/sync-credentials.js";
import { settle, waitFor } from "./helpers.js";
import { hostCampaignRoom, hostKeptRun, lobbyCode, storageFor } from "./campaign-room-helpers.js";
import { openJoinLink, test } from "./live-room-helpers.js";
import { fakeSyncServer } from "./sync-ui-helpers.js";
import { clickStop, installWave6Helpers, routeStops, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";

/**
 * A player who syncs gets their campaign hero back on another device (#1481, docs/online-campaigns.md section 7): Ava takes
 * hero 2 of the host's run on one device, the table closes, the host opens the run in a new room, and Ava's other device,
 * which has never seen the campaign, joins and is in hero 2 with nobody pressing anything. Both devices share a made-up
 * recovery code and one in-memory cloud; the rooms are the Worker's real room logic. Local gate, desktop contexts.
 */
const RECOVERY = "ABCDEFGHJKMNPQRSTUVWXYZ23";
/** Where to put screenshots of the second device's lobby, one per screen size (`MC_SHOTS=<folder>`); none by default. */
const SHOTS = process.env["MC_SHOTS"];
const SIZES = {
  desktop: [1440, 980],
  "tablet-landscape": [1180, 820],
  "tablet-portrait": [820, 1180],
  pixel: [412, 924],
  se: [375, 667],
} as const;

const seatStops = async (page: Page): Promise<string[]> =>
  ((await routeStops(page, "RoomLobby"))?.stops ?? []).map((s) => s.key).filter((key) => key.startsWith("seat:"));

test("a synced player's campaign hero is theirs again on their other device", async ({
  browser,
  baseURL,
  room: server,
}, info) => {
  test.skip(info.project.name !== "desktop", "four desktop contexts");
  test.setTimeout(300_000);
  const creds = await deriveCredentials(RECOVERY);
  const cloud = fakeSyncServer({ url: server.url });
  cloud.spaces.set(creds.spaceId, { token: creds.token, cursor: 0, epoch: 1_000, records: new Map() });

  const device = async (from: Browser, name: string, synced: boolean): Promise<Page> => {
    const context = await from.newContext({
      baseURL: baseURL!,
      locale: "en-US",
      reducedMotion: "reduce",
      viewport: { width: 1440, height: 980 },
      storageState: storageFor(baseURL!, name),
      ...(SHOTS ? { deviceScaleFactor: 2 } : {}),
    });
    await cloud.install(context);
    if (synced) await context.addInitScript((code) => localStorage.setItem("mcsync.code", code), RECOVERY);
    const page = await context.newPage();
    await installWave6Helpers(page);
    await quietGuide(page);
    return page;
  };
  const inLobby = async (page: Page, code: string): Promise<void> => {
    await openJoinLink(page, code);
    await waitForScene(page, "RoomLobby", 30000);
    await waitFor(
      async () => ((await visibleTexts(page)).some((t) => /^CAMPAIGN$/i.test(t.text)) ? true : null),
      "the campaign banner",
      30000,
    );
  };
  /** The heroes this device holds, by its own room state. */
  const holds = (page: Page): Promise<readonly string[]> =>
    page.evaluate(async () => {
      const room = (await import("/src/platform/room.ts" as string)) as typeof import("../src/platform/room.js");
      return room.roomState().mySeats;
    });
  const inHero = (page: Page, seat: string, what: string): Promise<true> =>
    waitFor(async () => ((await holds(page)).join() === seat ? true : null), what, 15000);
  const asked = () => server.sent.filter((m) => m.kind === "seat-request" && !m.host).map((m) => m["seat"]);

  const host = await device(browser, "Hosty", false);
  const first = await device(browser, "Ava", true);
  const guest = await device(browser, "Ben", false);
  const second = await device(browser, "Ava", true);
  try {
    await hostCampaignRoom(host, false);
    await inLobby(first, await lobbyCode(host));
    const seats = await waitFor(
      async () => {
        const keys = await seatStops(first);
        return keys.length >= 2 ? keys : null;
      },
      "both heroes offered",
      15000,
    );
    expect(asked(), "nothing is remembered yet").toEqual([]);
    await clickStop(first, seats[1]!, "RoomLobby");
    await waitFor(() => Promise.resolve(asked().length === 1 ? true : null), "hero 2 taken", 15000);
    expect(asked()).toEqual(["h2"]);
    await inHero(first, "h2", "the first device in hero 2");
    // It reaches the player's cloud, sealed, with the next push.
    const record = await recordKeyOf(creds, `ls:${CAMPAIGN_SEATS_KEY}`);
    await waitFor(
      () => Promise.resolve(cloud.spaces.get(creds.spaceId)!.records.has(record) ? true : null),
      "the seat in the player's cloud",
      60000,
    );

    await server.room()!.shutdown("ended");
    await first.context().close();
    await hostKeptRun(host, false);
    const code = await lobbyCode(host);

    // Someone without sync joins first: they are offered both heroes and given neither.
    await inLobby(guest, code);
    await waitFor(
      async () => ((await seatStops(guest)).length >= 2 ? true : null),
      "both heroes offered to Ben",
      15000,
    );
    await settle(guest);
    expect(asked()).toEqual(["h2"]);
    expect(await holds(guest)).toEqual([]);

    await inLobby(second, code);
    await waitFor(() => Promise.resolve(asked().length === 2 ? true : null), "the second device in its hero", 30000);
    expect(asked()).toEqual(["h2", "h2"]);
    await inHero(second, "h2", "the second device in hero 2");
    expect(await holds(guest)).toEqual([]);
    await waitFor(
      async () => ((await visibleTexts(host)).some((t) => /\bAva\b/.test(t.text)) ? true : null),
      "Ava in the host's lobby",
      15000,
    );

    // The rooms heard nothing that leads back to the player's sync.
    const said = JSON.stringify(server.sent);
    for (const secret of [RECOVERY, creds.spaceId, creds.token]) expect(said).not.toContain(secret);

    if (SHOTS) {
      for (const [name, [width, height]] of Object.entries(SIZES)) {
        await second.setViewportSize({ width, height });
        await settle(second, { quietMs: 800, maxMs: 5000 });
        await second.screenshot({ path: `${SHOTS}/${name}.png` });
      }
    }
  } finally {
    for (const page of [host, first, guest, second]) await page.context().close();
  }
});
