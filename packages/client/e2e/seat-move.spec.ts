import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { activeScenes, clickText, settle, waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";
import { openJoinLink, test } from "./live-room-helpers.js";

/**
 * A player moves their own seat to another device mid-turn and back (#886, docs/seat-moves.md), against the Worker's real
 * room logic (`live-room-helpers.ts`): by the claim code the device with the seat shows, and by the sync identity both
 * devices share. The host does nothing for either. Local gate, two or three desktop browser contexts.
 */

interface Player {
  readonly context: BrowserContext;
  readonly page: Page;
}

/** A made-up recovery code of the right shape: both of the player's devices have it, and no sync service answers to it. */
const RECOVERY = "ABCDEFGHJKMNPQRSTUVWXYZ23";

async function device(browser: Browser, baseURL: string, name: string, synced = false): Promise<Player> {
  const context = await browser.newContext({
    baseURL,
    locale: "en-US",
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  await installWave6Helpers(page);
  await quietGuide(page);
  await page.addInitScript(
    ([onlineName, recovery]) => {
      localStorage.setItem(
        "mc-settings",
        JSON.stringify({
          version: 1,
          onlineName,
          villainAutoAdvance: "on",
          flipEncounterCards: false,
          holdEncounterCards: false,
        }),
      );
      if (recovery) localStorage.setItem("mcsync.code", recovery);
    },
    [name, synced ? RECOVERY : ""] as const,
  );
  return { context, page };
}

const waitForLine = (page: Page, line: RegExp, label: string): Promise<true> =>
  waitFor(
    async () =>
      (await visibleTexts(page)).some((t) => t.scene === "Board" && line.test(t.text.replace(/^[^\w]+/, "").trim()))
        ? true
        : null,
    label,
    45000,
  );

const MY_TURN = /^Your turn/;
const AVAS_TURN = /^Ava's turn \(Captain Marvel\)/;
const sheet = (page: Page) => page.locator("mc-seat-move-dialog");

const endTurnShown = async (page: Page): Promise<boolean> =>
  (await visibleTexts(page)).some((t) => t.scene === "Board" && /^end turn/i.test(t.text.trim()));

/** The hands are dealt: Mara (s1) hosts, and Ava (s2) has the seat on her first device. One of them syncs, or neither. */
async function dealt(browser: Browser, baseURL: string, synced: boolean, hostSynced = false) {
  const host = await device(browser, baseURL, "Mara", hostSynced);
  await host.page.goto("/?screen=room-play-host&name=Mara&setup=1&undo=ask");
  const code = await waitFor(
    async () => (await host.page.evaluate(() => (globalThis as { __mcRoomCode?: string | null }).__mcRoomCode)) ?? null,
    "the room code",
    60000,
  );
  const phone = await device(browser, baseURL, "Ava", synced);
  await phone.page.goto(`/?screen=room-play-guest&code=${code}&name=Ava`);
  await waitForScene(host.page, "SetupDeal", 60000);
  await waitForScene(phone.page, "SetupDeal", 60000);
  return { host, phone, code };
}

/** The host has ended its turn; Ava is in the middle of hers on her first device. */
async function avasTurn(browser: Browser, baseURL: string, synced: boolean) {
  const { host, phone, code } = await dealt(browser, baseURL, synced);
  await clickText(host.page, "Keep all", { sceneKey: "SetupDeal" });
  await clickText(phone.page, "Keep all", { sceneKey: "SetupDeal", timeoutMs: 45000 });
  await waitForScene(phone.page, "Board", 60000);
  await waitForScene(host.page, "Board", 60000);
  await waitForLine(host.page, MY_TURN, "the host's turn");
  await clickText(host.page, "End turn", { sceneKey: "Board" });
  await waitForLine(phone.page, MY_TURN, "Ava's turn on her first device");
  return { host, phone, code };
}

/** Pause > Move to another device: the claim half of the `ROOM-CLAIM` the sheet shows. */
async function seatCode(page: Page, room: string): Promise<string> {
  await page.keyboard.press("Escape");
  await waitForScene(page, "PauseOverlay");
  await clickStop(page, "seat-move", "PauseOverlay");
  const shown = sheet(page).locator('[data-key="code"]');
  await expect(shown).toBeVisible({ timeout: 15000 });
  const [code, claim] = (await shown.innerText()).trim().split("-");
  expect(code).toBe(room);
  return claim ?? "";
}

test("a claim code moves the seat mid-turn, and another one moves it back", async ({
  browser,
  baseURL,
  room,
}, info) => {
  test.skip(info.project.name !== "desktop", "three desktop contexts");
  test.setTimeout(300_000);
  const { host, phone, code } = await avasTurn(browser, baseURL!, false);
  const pc = await device(browser, baseURL!, "Ava");
  try {
    const claim = await seatCode(phone.page, code);
    expect(claim).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
    await openJoinLink(pc.page, `${code}-${claim}`);
    await waitForScene(pc.page, "Board", 60000);
    await waitForLine(pc.page, MY_TURN, "Ava's turn on the new device");

    // The old device is a watcher, says where the seat went, and offers no way to act.
    await expect(sheet(phone.page)).toContainText("Your seat is on your other device now", { timeout: 30000 });
    await clickStop(phone.page, "watch", "SeatMoveOverlay");
    await waitForLine(phone.page, AVAS_TURN, "the old device watching its own turn");
    await waitForLine(host.page, AVAS_TURN, "the host still seeing Ava's turn");
    expect(await endTurnShown(pc.page), "the new device can end the turn").toBe(true);
    expect(await endTurnShown(phone.page), "the old device cannot").toBe(false);

    // And back, still in the same turn: the old device opens a code from the new one.
    const back = await seatCode(pc.page, code);
    expect(back).not.toBe(claim);
    await openJoinLink(phone.page, `${code}-${back}`);
    await waitForScene(phone.page, "Board", 60000);
    await waitForLine(phone.page, MY_TURN, "the seat back on the first device");
    await expect(sheet(pc.page)).toContainText("Your seat is on your other device now", { timeout: 30000 });

    // The turn ends once, from the device that has the seat, and the round goes on.
    const before = room.room()!.logLength();
    const moves = () => room.sent.filter((m) => m.kind === "propose").length;
    const asked = moves();
    await clickText(phone.page, "End turn", { sceneKey: "Board" });
    await settle(phone.page);
    await clickText(host.page, "Decline", { sceneKey: "ChoiceOverlay", timeoutMs: 45000 });
    expect(room.room()!.logLength()).toBeGreaterThan(before);
    expect(moves() - asked, "one move, from one device").toBe(1);
  } finally {
    for (const player of [pc, phone, host]) await player.context.close();
  }
});

test("a second device on the same sync identity continues the seat, and the first takes it back", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "three desktop contexts");
  test.setTimeout(300_000);
  const { host, phone, code } = await avasTurn(browser, baseURL!, true);
  const pc = await device(browser, baseURL!, "Ava", true);
  try {
    // It joins by the room's own code, as anyone would: it watches, and is told that its player has a seat here.
    await openJoinLink(pc.page, code);
    await waitForScene(pc.page, "Board", 60000);
    await expect(sheet(pc.page)).toContainText("Continue here", { timeout: 30000 });
    await pc.page.waitForTimeout(1500);
    await waitForLine(phone.page, MY_TURN, "nothing moved without a press");
    expect(await endTurnShown(phone.page)).toBe(true);
    await clickStop(pc.page, "claim", "SeatMoveOverlay");
    await waitForLine(pc.page, MY_TURN, "the turn on the new device");

    await expect(sheet(phone.page)).toContainText("Take it back", { timeout: 30000 });
    await clickStop(phone.page, "claim", "SeatMoveOverlay");
    await waitForLine(phone.page, MY_TURN, "the turn back on the first device");
    await waitForLine(pc.page, AVAS_TURN, "the second device watching again");
    await waitForLine(host.page, AVAS_TURN, "the host undisturbed");
  } finally {
    for (const player of [pc, phone, host]) await player.context.close();
  }
});

test("a seat that moves during the mulligan takes the mulligan with it", async ({ browser, baseURL, room }, info) => {
  test.skip(info.project.name !== "desktop", "three desktop contexts");
  test.setTimeout(300_000);
  const { host, phone, code } = await dealt(browser, baseURL!, true);
  const pc = await device(browser, baseURL!, "Ava", true);
  try {
    await clickText(host.page, "Keep all", { sceneKey: "SetupDeal" });
    await waitFor(
      async () =>
        (await visibleTexts(phone.page)).some((t) => t.scene === "SetupDeal" && /^keep all/i.test(t.text.trim()))
          ? true
          : null,
      "Ava's mulligan on her first device",
      45000,
    );
    await openJoinLink(pc.page, code);
    await expect(sheet(pc.page)).toContainText("Continue here", { timeout: 60000 });
    await clickStop(pc.page, "claim", "SeatMoveOverlay");

    // The first device leaves the opening hand for the watch, and says where the seat went.
    await waitForScene(phone.page, "Board", 60000);
    await expect(sheet(phone.page)).toContainText("Take it back", { timeout: 30000 });
    expect((await visibleTexts(phone.page)).some((t) => /^keep all/i.test(t.text.trim()))).toBe(false);
    expect(room.sent.filter((m) => m.kind === "propose")).toHaveLength(0);
    if (process.env["MC_SHOT"]) await phone.page.screenshot({ path: process.env["MC_SHOT"] });

    // Taken back, the mulligan is hers to answer there again, and on no other device.
    await clickStop(phone.page, "claim", "SeatMoveOverlay");
    await waitForScene(phone.page, "ChoiceOverlay", 60000);
    await expect(sheet(pc.page)).toContainText("Take it back", { timeout: 30000 });
    expect(await activeScenes(pc.page)).not.toContain("ChoiceOverlay");
  } finally {
    for (const player of [pc, phone, host]) await player.context.close();
  }
});

test("a host whose own hero moves during the mulligan is told, and takes it back", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "three desktop contexts");
  test.setTimeout(300_000);
  const { host, phone, code } = await dealt(browser, baseURL!, false, true);
  const pc = await device(browser, baseURL!, "Mara", true);
  const keepShown = async (): Promise<boolean> =>
    (await visibleTexts(host.page)).some((t) => t.scene === "SetupDeal" && /^keep all/i.test(t.text.trim()));
  try {
    await openJoinLink(pc.page, code);
    await expect(sheet(pc.page)).toContainText("Continue here", { timeout: 60000 });
    expect(await keepShown(), "the host's own mulligan").toBe(true);
    await clickStop(pc.page, "claim", "SeatMoveOverlay");

    // It goes on hosting from the opening hand, without the mulligan.
    await expect(sheet(host.page)).toContainText("Take it back", { timeout: 30000 });
    await waitForScene(pc.page, "ChoiceOverlay", 60000);
    expect(await activeScenes(host.page)).toContain("SetupDeal");
    expect(await keepShown()).toBe(false);
    if (process.env["MC_SHOT"]) await host.page.screenshot({ path: process.env["MC_SHOT"] });

    await clickStop(host.page, "claim", "SeatMoveOverlay");
    await expect(sheet(host.page)).toHaveCount(0, { timeout: 30000 });
    await waitFor(async () => ((await keepShown()) ? true : null), "the mulligan back with the host", 45000);

    // Moved again, and answered on the other device with the host's notice unread: it is still there on the board.
    await expect(sheet(pc.page)).toContainText("Take it back", { timeout: 30000 });
    await clickStop(pc.page, "claim", "SeatMoveOverlay");
    await expect(sheet(host.page)).toContainText("Take it back", { timeout: 30000 });
    await clickText(pc.page, "Decline", { sceneKey: "ChoiceOverlay", timeoutMs: 45000 });
    await clickText(phone.page, "Keep all", { sceneKey: "SetupDeal", timeoutMs: 45000 });
    await waitForScene(host.page, "Board", 60000);
    await settle(host.page);
    await expect(sheet(host.page)).toContainText("Take it back", { timeout: 15000 });
    await clickStop(host.page, "claim", "SeatMoveOverlay");
    await waitForLine(host.page, MY_TURN, "the host's own turn, taken back on the board");
  } finally {
    for (const player of [pc, phone, host]) await player.context.close();
  }
});

test("Play online offers the seat: on the device that has it, and on the player's other one", async ({
  browser,
  baseURL,
  room,
}, info) => {
  test.skip(info.project.name !== "desktop", "three desktop contexts");
  test.setTimeout(300_000);
  const { host, phone, code } = await avasTurn(browser, baseURL!, true);
  const pc = await device(browser, baseURL!, "Ava", true);
  try {
    // The device that holds the seat named the room itself. Back through Play online, it is in its own seat again.
    const beacon = await phone.page.evaluate(() => localStorage.getItem("mc-online-seat"));
    expect(JSON.parse(beacon!)).toMatchObject({ code });
    await phone.page.goto("/?screen=online");
    await expect(phone.page.locator("mc-online-seat")).toContainText(code);
    await clickStop(phone.page, "continue", undefined, 30000);
    await waitForScene(phone.page, "Board", 60000);
    await waitForLine(phone.page, MY_TURN, "its own seat, back");
    expect(room.sent.filter((m) => m.kind === "seat-claim")).toHaveLength(0);

    // The other device has the value as sync would bring it.
    await pc.page.addInitScript((value) => localStorage.setItem("mc-online-seat", value), beacon!);
    await pc.page.goto("/?screen=online");
    await clickStop(pc.page, "continue", undefined, 30000);
    await waitForScene(pc.page, "Board", 60000);
    await waitForLine(pc.page, MY_TURN, "the turn on the other device");
    await waitForLine(phone.page, AVAS_TURN, "the first device watching");
    expect(room.sent.filter((m) => m.kind === "seat-claim")).toHaveLength(1);
  } finally {
    for (const player of [pc, phone, host]) await player.context.close();
  }
});

test("a seated guest's Concede frees the seat and stays a watch", async ({ browser, baseURL, room }, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(300_000);
  const { host, phone } = await avasTurn(browser, baseURL!, true);
  try {
    await phone.page.keyboard.press("Escape");
    await waitForScene(phone.page, "PauseOverlay");
    await clickStop(phone.page, "concede", "PauseOverlay");
    await clickStop(phone.page, "concede-confirm-yes", "PauseOverlay");
    await waitForLine(phone.page, /^Captain Marvel has no player/, "the seat given up");
    // The seat's own table stays up, its End turn greyed, until the watch is ready to take its place.
    await waitForLine(phone.page, /^Watching a replay/, "the table, watched");
    // The watch must not take the player back to the seat they have just left.
    await phone.page.waitForTimeout(2500);
    await waitForLine(phone.page, /^Captain Marvel has no player/, "still watching");
    expect(await endTurnShown(phone.page)).toBe(false);
    expect(room.sent.filter((m) => m.kind === "seat-release")).toHaveLength(1);
  } finally {
    for (const player of [phone, host]) await player.context.close();
  }
});
