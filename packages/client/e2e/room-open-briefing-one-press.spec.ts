import { expect, type Browser, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, routeStops, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";
import { openJoinLink, test } from "./live-room-helpers.js";
import { hostCampaignRoom, storageFor } from "./campaign-room-helpers.js";

/**
 * One press of Open the Briefing opens the Briefing (reported by @GarethMagi: it took two). The host of a campaign room,
 * with both heroes seated, presses the footer's button once, with a real pointer press at its centre and no retry, and
 * the run's Briefing opens: in a fresh room, and after the host reloads the page and rejoins it. Written for the local
 * gate; not CI.
 */

async function player(browser: Browser, baseURL: string, name: string): Promise<Page> {
  const context = await browser.newContext({
    baseURL,
    locale: "en-US",
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 980 },
    storageState: storageFor(baseURL, name),
  });
  const page = await context.newPage();
  await installWave6Helpers(page);
  await quietGuide(page);
  return page;
}

async function lobbyCode(page: Page): Promise<string> {
  const text = await waitFor(
    async () => (await visibleTexts(page)).find((t) => /^[A-Z0-9]{3} [A-Z0-9]{3}$/.test(t.text.trim()))?.text,
    "the room code in the lobby",
    30000,
  );
  return text.replace(/\s/g, "");
}

/** Presses Open the Briefing once, where it is drawn, and expects the Briefing. */
async function pressOnceForBriefing(page: Page): Promise<void> {
  // The campaign room's footer, not a plain room's Start: its words are up before the press.
  await waitFor(
    async () => ((await visibleTexts(page)).some((t) => t.text.trim() === "Open the Briefing") ? true : null),
    "Open the Briefing in the footer",
    30000,
  );
  // Aim only once the button has stopped moving (seats still arriving redraw the footer, and settle() watches the
  // canvas, not the Lit footer). No scroll into view: a button past the edge is the bug this spec guards.
  let last = "";
  const start = await waitFor(
    async () => {
      await settle(page, { quietMs: 300, maxMs: 2000 });
      const stop = (await routeStops(page, "RoomLobby"))?.stops.find((s) => s.key === "start");
      if (!stop) return null;
      const where = JSON.stringify(stop.rect);
      const still = where === last;
      last = where;
      return still ? stop : null;
    },
    "Open the Briefing, holding still",
    30000,
  );
  await page.mouse.click(start.rect.x + start.rect.width / 2, start.rect.y + start.rect.height / 2);
  await waitFor(
    async () => ((await activeScenes(page)).includes("CampaignBriefing") ? true : null),
    "the Briefing after one press",
    20000,
  );
  expect(await activeScenes(page)).toContain("CampaignBriefing");
}

for (const reload of [false, true]) {
  test(`one press of Open the Briefing opens the Briefing${reload ? " after the host reloads" : ""}`, async ({
    browser,
    baseURL,
  }, info) => {
    test.skip(info.project.name !== "desktop", "a desktop pointer press");
    test.setTimeout(240_000);
    const host = await player(browser, baseURL!, "Hosty");
    const guest = await player(browser, baseURL!, "Guesty");
    try {
      await hostCampaignRoom(host, false);
      const code = await lobbyCode(host);
      await openJoinLink(guest, code);
      await waitForScene(guest, "RoomLobby", 30000);
      await clickStop(guest, "seat:h2", "RoomLobby", 30000);
      await clickStop(host, "seat:h1", "RoomLobby", 30000);
      if (reload) {
        // The dev jump's parameters go first: a dev jump wins over the room on a reload.
        await host.evaluate(() => {
          const params = new URLSearchParams(location.search);
          params.delete("screen");
          history.replaceState(null, "", `${location.pathname}${params.size ? `?${params}` : ""}${location.hash}`);
        });
        await host.reload();
        await waitForScene(host, "RoomLobby", 60000);
        expect(await lobbyCode(host)).toBe(code);
      }
      await pressOnceForBriefing(host);
    } finally {
      await guest.context().close();
      await host.context().close();
    }
  });
}
