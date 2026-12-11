import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { clickText, settle, waitFor } from "./helpers.js";
import { installWave6Helpers, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";
import { test } from "./live-room-helpers.js";

test.use({ roomOptions: { hostMigration: true } });

/**
 * Host migration (issue #884, docs/host-migration.md section 3, P16): a live room whose host changes while the game runs,
 * played from two browser contexts through the dev jumps `?screen=room-play-host` and `?screen=room-play-guest`. The room is
 * the real one (`live-room-helpers.ts`, with `hostMigration` on): the Worker's room logic behind a local server, its clock
 * moved ahead by the spec so the 60 s grace does not take 60 s.
 *
 * - A planned hand-over: the host hands the game to the seated guest, whose page becomes the host and whose next move
 *   reaches the old host's page.
 * - An unplanned take-over: the host's page closes, the grace passes, and the guest (the host's named co-host) takes over by
 *   itself and carries on.
 *
 * The hand-over and co-host requests are sent as the host's own socket would send them (`room.sendAsHost`): the controls for
 * them are the lobby's settings groups (Co-hosts, Hand over hosting), and a started game has no screen that leads back to
 * the lobby, so the table's page cannot press them. Their wording and wiring are the lobby's own tests
 * (`lobby-hosting-model.test.ts`). Written for the local gate, with the other live specs; not run by CI.
 */

const SLOT = "t1";

interface Player {
  readonly context: BrowserContext;
  readonly page: Page;
}

async function open(browser: Browser, baseURL: string, url: string): Promise<Player> {
  const context = await browser.newContext({
    baseURL,
    locale: "en-US",
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  await installWave6Helpers(page);
  await quietGuide(page);
  // The suite's settings (playwright.config.ts): the villain phase advances by itself, so the round turns over unattended.
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, villainAutoAdvance: "on", flipEncounterCards: false, holdEncounterCards: false }),
    ),
  );
  await page.goto(url);
  return { context, page };
}

const hasLine = async (page: Page, line: RegExp): Promise<boolean> =>
  (await visibleTexts(page)).some((t) => t.scene === "Board" && line.test(t.text.replace(/^[^\w]+/, "").trim()));

const waitForLine = (page: Page, line: RegExp, label: string): Promise<true> =>
  waitFor(async () => ((await hasLine(page, line)) ? true : null), label, 45000);

interface Seen {
  readonly role: string;
  readonly slot: { readonly state: string; readonly hostSeat?: string; readonly order: readonly string[] } | null;
}

/** What this device's room state says: its role, and the standard table's host slot as the room last said it. */
const seen = (page: Page): Promise<Seen> =>
  page.evaluate((slot) => {
    const read = (globalThis as { __mcRoomState?: () => { role: string; hostSlots: Record<string, Seen["slot"]> } })
      .__mcRoomState;
    const state = read?.();
    return { role: state?.role ?? "none", slot: state?.hostSlots[slot] ?? null };
  }, SLOT);

const waitForSeen = (page: Page, done: (s: Seen) => boolean, label: string, ms = 60000): Promise<Seen> =>
  waitFor(
    async () => {
      const s = await seen(page);
      return done(s) ? s : null;
    },
    label,
    ms,
  );

/** Both pages on the Board, the host (Mara, s1) having ended its turn so the guest (Ava, s2) is up. */
async function startGame(browser: Browser, baseURL: string): Promise<{ host: Player; guest: Player }> {
  const host = await open(browser, baseURL, "/?screen=room-play-host&name=Mara&setup=1&undo=ask");
  const code = await waitFor(
    async () => (await host.page.evaluate(() => (globalThis as { __mcRoomCode?: string | null }).__mcRoomCode)) ?? null,
    "the room code",
    60000,
  );
  const guest = await open(browser, baseURL, `/?screen=room-play-guest&code=${code}&name=Ava`);
  await waitForScene(host.page, "SetupDeal", 60000);
  await waitForScene(guest.page, "SetupDeal", 60000);
  await clickText(host.page, "Keep all", { sceneKey: "SetupDeal" });
  await clickText(guest.page, "Keep all", { sceneKey: "SetupDeal", timeoutMs: 45000 });
  await waitForScene(guest.page, "Board", 60000);
  await waitForScene(host.page, "Board", 60000);
  await waitForLine(host.page, /^Your turn/, "the host's turn");
  await clickText(host.page, "End turn", { sceneKey: "Board" });
  await settle(host.page);
  await waitForLine(guest.page, /^Your turn/, "the guest's turn");
  await waitForLine(host.page, /^Ava's turn \(Captain Marvel\)/, "the host seeing the guest's turn");
  return { host, guest };
}

test("a planned hand-over: the guest's page hosts, and its next move reaches the old host", async ({
  browser,
  baseURL,
  room,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(300_000);
  const { host, guest } = await startGame(browser, baseURL!);
  try {
    expect((await seen(host.page)).role).toBe("host");
    expect((await seen(guest.page)).role).toBe("guest");
    const before = room.room()!.logLength();

    // The host hands hosting to the seat Ava holds. The room asks her page, which takes over once its game is ready.
    await room.sendAsHost({ ch: "room", kind: "host-handoff", slot: SLOT, to: "s2" });
    await waitForSeen(guest.page, (s) => s.role === "host", "the guest's page hosting");
    await waitForSeen(host.page, (s) => s.role === "guest", "the old host's page a guest");
    for (const player of [host, guest]) {
      const s = await waitForSeen(
        player.page,
        (each) => each.slot?.state === "present" && each.slot.hostSeat === "s2",
        "the room saying seat s2 hosts",
      );
      expect(s.slot?.state).toBe("present");
    }

    // The game goes on from the new host: its own turn is still up, and ending it reaches the old host's page.
    await waitForLine(guest.page, /^Your turn/, "the guest still on its turn");
    await clickText(guest.page, "End turn", { sceneKey: "Board" });
    await settle(guest.page);
    await clickText(host.page, "Decline", { sceneKey: "ChoiceOverlay", timeoutMs: 45000 });
    await clickText(guest.page, "Decline", { sceneKey: "ChoiceOverlay", timeoutMs: 45000 });
    await waitForLine(guest.page, /^Your turn/, "round 2 on the guest's turn");
    await waitForLine(host.page, /^Ava's turn \(Captain Marvel\)/, "the old host seeing round 2");
    expect(room.room()!.logLength()).toBeGreaterThan(before);
  } finally {
    await guest.context.close();
    await host.context.close();
  }
});

test("an unplanned take-over: the host's page closes, the grace passes, the co-host hosts and carries on", async ({
  browser,
  baseURL,
  room,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(300_000);
  const { host, guest } = await startGame(browser, baseURL!);
  try {
    // Ava is named as the successor, so she is offered the room as soon as the grace is over.
    await room.sendAsHost({ ch: "room", kind: "host-order", slot: SLOT, order: ["s2"] });
    await waitForSeen(guest.page, (s) => s.slot?.order.includes("s2") === true, "the co-host order reaching the guest");
    const before = room.room()!.logLength();

    await host.context.close();
    // The room marks the table vacant and waits out the grace: the guest is still a guest, and nobody hosts yet.
    await waitForSeen(guest.page, (s) => s.slot?.state === "vacant", "the table vacant");
    expect((await seen(guest.page)).role).toBe("guest");

    // 60 s on the room's clock, then its alarm: the offer goes to Ava, whose page claims it and becomes the host.
    await room.advanceClock(60_000);
    await waitForSeen(guest.page, (s) => s.role === "host", "the guest's page taking over");
    await waitForSeen(
      guest.page,
      (s) => s.slot?.state === "present" && s.slot.hostSeat === "s2",
      "the room's host row",
    );

    // The game continues on the new host: its turn is still up and ending it is taken by the room.
    await waitForLine(guest.page, /^Your turn/, "the guest still on its turn");
    await clickText(guest.page, "End turn", { sceneKey: "Board" });
    await settle(guest.page);
    await waitFor(
      async () => (room.room()!.logLength() > before ? true : null),
      "the new host's move in the room",
      45000,
    );
  } finally {
    await guest.context.close().catch(() => undefined);
    await host.context.close().catch(() => undefined);
  }
});
