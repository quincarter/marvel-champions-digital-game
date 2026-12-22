import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, type Browser, type Page } from "@playwright/test";
import { accessSubprotocols } from "@mc/sync-worker/room-access-protocol";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import type { WhoCanJoin } from "@mc/sync-worker/server-pass-protocol";
import { RoomAccess, serverPassword, type ServerPassword } from "../../room-server/src/access.js";
import {
  createRoomServer,
  type RoomAdmin,
  type RoomServer,
  type RoomServerOptions,
} from "../../room-server/src/server.js";
import { activeScenes, waitFor } from "./helpers.js";
import { copiedText, stubClipboard } from "./live-room-helpers.js";
import { clickStop, installWave6Helpers, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { declineMulligans, quietGuide } from "./wave6-helpers-b.js";

/** The real self-hosted room server (`packages/room-server`) for a spec, on a free port of this machine. */
export interface Hosted {
  readonly address: string;
  /** What its admin panel does in the rooms. */
  admin(): RoomAdmin;
  /** Its logo and background, which the admin panel's pictures page sets (the spec sets them where that page would). */
  branding(): RoomServer["branding"];
  /** Changes who can join, as Settings in its panel does. */
  asksFor(join: WhoCanJoin): void;
  /** Turns its Live now list on or off, as Network in its panel does. */
  listsRooms(liveList: boolean): void;
  restart(password: string): Promise<void>;
  /** Starts again with no rooms, as after every one of them has closed; the password and players' access stay. */
  restartEmpty(): Promise<void>;
  /** Takes it off the network, until `restart`. */
  down(): Promise<void>;
  /** A room on its Live now list, hosted by `name` (`more`: a scenario, difficulty and language, #1598); it stays until the server stops. */
  listRoom(name: string, more?: ListedRoomMore): Promise<void>;
  stop(): Promise<void>;
}

export interface ListedRoomMore {
  readonly scenario?: { readonly id: string; readonly name: string };
  readonly difficulty?: "standard" | "expert" | "extreme";
  readonly lang?: string;
}

/** Starts one for a game served from `origin`. `asks`: what it wants of a player besides the password. */
export async function hosted(
  origin: string,
  password: string,
  asks: Pick<RoomServerOptions, "join" | "passes" | "name"> = {},
): Promise<Hosted> {
  const dir = mkdtempSync(join(tmpdir(), "mc-room-server-"));
  let server: RoomServer | null = null;
  let port = 0;
  let access: ServerPassword;
  const start = async (password: string): Promise<void> => {
    access = serverPassword(join(dir, "access.json"), password);
    server = createRoomServer({
      ...asks,
      access,
      database: join(dir, "rooms.sqlite"),
      allowedOrigins: origin,
      log: () => {},
    });
    port = await server.listen(port, "127.0.0.1");
  };
  const down = async (): Promise<void> => {
    await server?.close();
    server = null;
  };
  await start(password);
  const address = `http://127.0.0.1:${port}`;
  return {
    address,
    admin: () => server!.admin,
    branding: () => server!.branding,
    asksFor: (join) => server!.configure({ access, join }),
    listsRooms: (liveList) => server!.configure({ access, liveList }),
    down,
    listRoom: async (name, more = {}) => {
      const entered = new RoomAccess(access).signIn(access.password, "e2e", 0);
      if (!entered.ok) throw new Error("the server refused its own password");
      const made = await fetch(`${address}/room`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${entered.token}` },
        body: JSON.stringify({ lobby: true }),
      });
      const room = (await made.json()) as RoomCreated;
      const ws = new WebSocket(
        `${address.replace("http", "ws")}/room/${room.roomId}/ws`,
        accessSubprotocols(entered.token),
      );
      const say = (message: object) => ws.send(JSON.stringify({ v: 1, ch: "room", ...message }));
      await new Promise<void>((resolve, reject) => {
        ws.onerror = () => reject(new Error("the room's socket failed"));
        ws.onopen = () =>
          say({
            kind: "hello",
            token: room.hostToken,
            name,
            ...(more.lang ? { lang: more.lang } : {}),
            // No build: the listing then says none, so Live now's "Same version" filter (#1598) keeps it for any game.
            caps: ["seats"],
          });
        ws.onmessage = (event) => {
          const message = JSON.parse(String(event.data)) as { kind?: string; settings?: { listed?: boolean } };
          if (message.kind === "welcome") {
            say({ kind: "lobby-set", seats: [{ id: "s1" }, { id: "s2" }], settings: { listed: true } });
            if (more.scenario) {
              say({ kind: "host-activity", step: "scenario", scenario: more.scenario.name });
              say({
                kind: "table-plan",
                plan: { scenarioId: more.scenario.id, modularSetIds: [], difficulty: more.difficulty ?? "standard" },
              });
            }
          }
          if (message.kind === "lobby" && message.settings?.listed) resolve();
        };
      });
    },
    restartEmpty: async () => {
      await down();
      for (const file of readdirSync(dir)) if (file.startsWith("rooms.sqlite")) rmSync(join(dir, file));
      await start(access.password);
    },
    restart: async (password) => {
      await down();
      await start(password);
    },
    stop: async () => {
      await down();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** Makes `page` the desktop app, whose shell answers the LAN commands (`src-tauri/src/lan.rs`) with `lan`. */
export async function desktopShell(page: Page, lan: (command: string) => unknown): Promise<void> {
  await page.exposeFunction("__lan", lan);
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
}

/** A player of their own (own saves), with a name. */
export async function player(browser: Browser, baseURL: string, name: string): Promise<Page> {
  const context = await browser.newContext({
    baseURL,
    locale: "en-US",
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  await installWave6Helpers(page);
  await quietGuide(page);
  await stubClipboard(page);
  await page.addInitScript((onlineName) => {
    const stored = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as Record<string, unknown>;
    const settings = { version: 1, villainAutoAdvance: "on", flipEncounterCards: false, holdEncounterCards: false };
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, ...stored, onlineName }));
  }, name);
  return page;
}

export const dialog = (page: Page) => page.locator("mc-room-server-dialog");

export async function typePassword(page: Page, password: string): Promise<void> {
  const field = dialog(page).locator('[data-stop="password"] input');
  await expect(field).toBeVisible({ timeout: 30_000 });
  await field.fill(password);
  await field.press("Enter");
  await expect(dialog(page)).toHaveCount(0);
}

/** Points a player's rooms at a server from Play online. */
export async function useServer(page: Page, address: string, password: string): Promise<void> {
  await page.goto("/?screen=online");
  await waitForScene(page, "Online", 30_000);
  await page.locator('[data-scene="Online"] [data-stop="server"]').click();
  await dialog(page).locator('[data-stop="custom"]').click();
  await dialog(page).locator('[data-stop="field"] input').fill(address);
  await dialog(page).locator('[data-stop="check"]').click();
  await typePassword(page, password);
}

/** A single-player game that is open to watchers, past its mulligans. */
export async function watchableGame(page: Page): Promise<void> {
  await page.goto("/?screen=board&scenario=rhino&deck=drs-protection&seed=3&watch=1");
  await waitForScene(page, "Board", 60_000);
  await declineMulligans(page);
}

/** The watch link the host copies from Pause, as a path of this run's own site. */
export async function watchLink(host: Page): Promise<string> {
  await host.keyboard.press("Escape");
  await waitForScene(host, "PauseOverlay", 10_000);
  const listed = async () =>
    (await routeStops(host, "PauseOverlay"))?.stops.some(({ key }) => key === "watch-link") ? true : null;
  await waitFor(listed, "Copy watch link in Pause", 30_000);
  await clickStop(host, "watch-link", "PauseOverlay");
  const url = await waitFor(() => copiedText(host), "the copied watch link", 10_000);
  await host.keyboard.press("Escape");
  return `/?unlock=all${url.slice(url.indexOf("#"))}`;
}

/** The versus screen may hold the board back; a press ends it. */
export async function reachWatchedBoard(page: Page): Promise<void> {
  await waitFor(
    async () => {
      const scenes = await activeScenes(page);
      if (scenes.includes("Board") && scenes.includes("ReplayTransportOverlay")) return true;
      if (scenes.includes("ReplayVersus")) await page.keyboard.press("Space");
      return null;
    },
    "the watched board",
    60_000,
  );
}

/** A player's own address has no dev jump in it, and a reload would follow the jump instead of the room. */
export const dropDevJump = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const params = new URLSearchParams(location.search);
    for (const key of ["screen", "name", "setup", "code"]) params.delete(key);
    history.replaceState(null, "", `${location.pathname}?${params}`);
  });
