import type { Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { clickStop, routeStops, visibleTexts, waitForScene } from "./wave6-helpers-a.js";

/**
 * A campaign room for the room lobby specs: the host's fresh Shadowland run, brought into a newly hosted room, so the
 * footer reads Ready check and Open the Briefing. Needs the room server of `live-room-helpers.ts`.
 */

/** A player with a name and auto-advance on, so the lobby opens straight to hosting or joining. */
export const storageFor = (baseURL: string, name = "Hosty") => ({
  cookies: [],
  origins: [
    {
      origin: baseURL,
      localStorage: [
        {
          name: "mc-settings",
          value: JSON.stringify({ version: 1, villainAutoAdvance: "on", onlineName: name }),
        },
      ],
    },
  ],
});

const stopKeys = async (page: Page, scene: string): Promise<string[]> =>
  (await routeStops(page, scene))?.stops.map((s) => s.key) ?? [];

/** The host's fresh Shadowland run, brought into a newly hosted room: the footer reads Ready check and Open the Briefing. */
export async function hostCampaignRoom(page: Page, phone: boolean): Promise<void> {
  await page.goto("/?screen=shadowland-dossier&fresh=1");
  await waitForScene(page, "CampaignBriefing", 60000);
  await settle(page);
  await hostKeptRun(page, phone);
}

/** The code the lobby shows ("ABC DEF"), without its space. */
export async function lobbyCode(page: Page): Promise<string> {
  const text = await waitFor(
    async () => (await visibleTexts(page)).find((t) => /^[A-Z0-9]{3} [A-Z0-9]{3}$/.test(t.text.trim()))?.text,
    "the room code in the lobby",
    30000,
  );
  return text.replace(/\s/g, "");
}

/** Brings the first campaign run this device keeps into a newly hosted room. */
export async function hostKeptRun(page: Page, phone: boolean): Promise<void> {
  await page.goto("/?screen=online");
  await waitForScene(page, "Online", 30000);
  await clickStop(page, "host", "Online");
  await waitForScene(page, "RoomLobby", 30000);
  // A phone shows the room's settings (where the game mode is) on a tab of their own.
  if (phone) await clickStop(page, "tab:settings", "RoomLobby");
  await clickStop(page, "epicmode:change", "RoomLobby");
  await waitForScene(page, "RoomModePickerOverlay", 15000);
  await clickStop(page, "mode:campaign", "RoomModePickerOverlay");
  await clickStop(page, "play", "RoomModePickerOverlay");
  await waitForScene(page, "RoomRunPickerOverlay", 15000);
  const run = await waitFor(
    async () => (await stopKeys(page, "RoomRunPickerOverlay")).find((k) => k.startsWith("run:")),
    "the run on the shelf",
    15000,
  );
  await clickStop(page, run, "RoomRunPickerOverlay");
  await waitFor(
    async () => ((await activeScenes(page)).includes("RoomRunPickerOverlay") ? null : true),
    "the run picker closing",
    30000,
  );
}
