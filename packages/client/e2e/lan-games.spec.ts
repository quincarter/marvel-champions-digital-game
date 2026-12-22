import { networkInterfaces } from "node:os";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { startLanServer, type LanServer } from "../../room-server/src/lan-server.js";
import { lanAnnouncement } from "@mc/sync-worker/lan-protocol";
import { trackPageErrors, waitFor, waitForText } from "./helpers.js";
import { copiedText } from "./live-room-helpers.js";
import { player } from "./room-server-helpers.js";
import { clickStop, installWave6Helpers, routeStops, waitForScene } from "./wave6-helpers-a.js";

/**
 * LAN games (#956), between two desktop apps on one network: one hosts on its own computer, the room shows up in the
 * other's "LAN games" by itself, and Join gets in, with no room server set and no password. The server is the real one
 * the app ships (`packages/room-server/src/lan-server.ts`); only the app's shell (`src-tauri/src/lan.rs`) is stood in for.
 */
class Network {
  server: LanServer | null = null;
  starts = 0;

  /** `address`: this computer's own, or one on its network, which a browser treats differently. */
  constructor(private readonly address = "127.0.0.1") {}

  async start(): Promise<object> {
    this.starts++;
    this.server ??= await startLanServer({ port: 0, discoveryPort: 0, host: this.address });
    const { port } = this.server;
    return { port, addresses: [`http://${this.address}:${port}`], discovery: true };
  }

  async stop(): Promise<void> {
    await this.server?.close();
    this.server = null;
  }

  answers(): { address: string; text: string }[] {
    if (!this.server) return [];
    const text = lanAnnouncement({ id: "e2e-lan-server", port: this.server.port, version: "e2e" });
    return [{ address: this.address, text }];
  }
}

async function desktopApp(browser: Browser, baseURL: string, name: string, network: Network): Promise<Page> {
  const page = await player(browser, baseURL, name);
  await page.exposeFunction("__lan", (command: string) =>
    command === "lan_probe" ? network.answers() : command === "lan_host_start" ? network.start() : network.stop(),
  );
  await page.addInitScript(() => {
    const global = window as unknown as Record<string, unknown> & { __lan: (command: string) => Promise<unknown> };
    global.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
    global.__TAURI_INTERNALS__ = {
      convertFileSrc: (path: string) => path,
      metadata: { currentWindow: { label: "main" }, currentWebview: { windowLabel: "main", label: "main" } },
      transformCallback: () => 0,
      invoke: async (command: string) => (command.startsWith("lan_") ? global.__lan(command) : null),
    };
  });
  await page.goto("/online");
  await waitForScene(page, "Online", 60_000);
  return page;
}

/** Opens a join link and stays in the browser, where the page offers the installed game first. */
async function openHere(page: Page, link: string): Promise<void> {
  await page.goto(link);
  await waitForText(page, "may be open in the desktop app", { sceneKey: "Boot", timeoutMs: 60_000 });
  await clickStop(page, "replay-link-action", "Boot");
}

const lists = (page: Page) => page.locator("mc-online-live");
const press = (page: Page, stop: string) => page.locator(`[data-stop^="${stop}"]`).first().click();

test("a room hosted on this network shows up in the other app's LAN games, and Join gets in", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(180_000);
  const network = new Network();
  const host = await desktopApp(browser, baseURL!, "Mara", network);
  const guest = await desktopApp(browser, baseURL!, "Ava", network);
  const errors = [trackPageErrors(host), trackPageErrors(guest)];
  try {
    await expect(lists(guest).first()).toContainText("No LAN games found.");
    await press(host, "host-lan");
    await waitForScene(host, "RoomLobby", 30_000);

    const row = guest.locator('mc-online-live [data-stop^="lan:"]');
    await expect(row).toHaveCount(1, { timeout: 15_000 });
    await expect(lists(guest).first()).toContainText("Mara");
    const stops = (await routeStops(guest, "Online"))?.stops.map(({ key }) => key) ?? [];
    expect(stops.some((key) => key.startsWith("lan:"))).toBe(true);
    await row.click();
    await waitForScene(guest, "RoomLobby", 30_000);
    const code = new URL(host.url()).searchParams.get("room");
    expect(new URL(guest.url()).searchParams.get("room")).toBe(code);
    await expect(host.locator("mc-room-lobby-page, [data-scene='RoomLobby']").first()).toContainText("Ava");

    // The host closes the room: the guest is told, and the server goes after it.
    await press(host, "back");
    await press(host, "close");
    await waitFor(async () => network.server === null, "the LAN server stops", 20_000);
    await waitForScene(guest, "Online", 30_000);
    await expect(lists(guest).first()).toContainText("No LAN games found.", { timeout: 15_000 });
    expect(network.starts).toBe(1);
    expect(errors.flat()).toEqual([]);
  } finally {
    await network.stop();
    await host.context().close();
    await guest.context().close();
  }
});

const SITE = "https://marvel.champions-digital-game.com";
const homeAddress = (): string | undefined =>
  Object.values(networkInterfaces())
    .flat()
    .find((at) => at?.family === "IPv4" && /^(10|192\.168)\./.test(at.address))?.address;

/** The game on its own https site, as a phone that scanned the QR code opens it: this run's build, served under that name. */
async function browserPage(browser: Browser, baseURL: string, allowed: boolean): Promise<Page> {
  const page = await player(browser, baseURL, "Ava");
  const context = page.context();
  await context.route(`${SITE}/**`, async (route) => {
    const { pathname, search } = new URL(route.request().url());
    await route.fulfill({ response: await context.request.get(`${baseURL}${pathname}${search}`) });
  });
  const cdp = await browser.newBrowserCDPSession();
  const { targetInfo } = await (await context.newCDPSession(page)).send("Target.getTargetInfo");
  await cdp.send("Browser.setPermission", {
    permission: { name: "local-network" },
    setting: allowed ? "granted" : "denied",
    origin: SITE,
    browserContextId: targetInfo.browserContextId!,
  });
  return page;
}

test("a browser joins by the link once the player allows the local network, and is told why when they don't", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "a desktop host and two browser pages");
  const address = homeAddress();
  test.skip(address === undefined, "this computer is on no home network");
  test.setTimeout(240_000);
  const network = new Network(address);
  const host = await desktopApp(browser, baseURL!, "Mara", network);
  const guest = await browserPage(browser, baseURL!, true);
  const refused = await browserPage(browser, baseURL!, false);
  try {
    await press(host, "host-lan");
    await waitForScene(host, "RoomLobby", 30_000);
    await press(host, "copy");
    const link = await waitFor(() => copiedText(host), "the room's link", 10_000);
    const there = link.replace(/^https?:\/\/[^/]+/, SITE);
    expect(decodeURIComponent(there)).toContain(address);

    await openHere(guest, there);
    await waitForScene(guest, "RoomLobby", 60_000);
    await expect(host.locator("[data-scene='RoomLobby']").first()).toContainText("Ava");

    await openHere(refused, there);
    await waitForScene(refused, "Online", 60_000);
    await expect(refused.locator('[data-scene="Online"]').first()).toContainText("this browser may not use it");
  } finally {
    await network.stop();
    for (const page of [host, guest, refused]) await page.context().close();
  }
});

test("a browser page has no LAN games: nothing of it shows", async ({ page }) => {
  await installWave6Helpers(page);
  await page.goto("/online");
  await waitForScene(page, "Online", 60_000);
  await expect(lists(page)).toHaveCount(1);
  await expect(page.locator('[data-stop="host-lan"]')).toHaveCount(0);
});
