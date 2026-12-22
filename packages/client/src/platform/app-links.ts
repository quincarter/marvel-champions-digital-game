/**
 * Game links opening the installed app (issue #862). The desktop app registers `marvelchampions://` links
 * (`marvelchampions://replay/<id>` and `watch/<id>`, Tauri's deep-link plugin, `src-tauri/`); the Android app claims
 * the game's own address through App Links (`https://marvel.champions-digital-game.com/#replay=<id>`,
 * `public/.well-known/`). Either way the link is turned into the game's own fragment (`#replay=`, `#watch=`,
 * `#receive=`, `#link=`), which Boot and Title already read once at startup (`replay/replay-link.ts`,
 * `save-data/receive-link.ts`), or `#account=`, the way back from signing in on the website (#1482), which the Account
 * page reads (`router/routes.ts` opens it).
 *
 * A replay file opened from outside the game travels the same way, as `#openfile=` (`platform/opened-file.ts`).
 *
 * A link the app was started with is put on the address before the game starts (`takeLaunchLink`, `main.ts`). A link
 * that arrives while it runs (the desktop's single instance forwards it, Android hands it to the open app) reloads the
 * page with it: games in progress are saved as they go, and Boot is the one place that knows how to open a link.
 */
import { detectPlatform, type Platform } from "./platform.js";
import { buildChannel, type BuildChannel } from "./build-channel.js";
import { GAME_URL } from "../site/site-urls.js";
import { IN_GAME_SCENES } from "../view/room-notices.js";
import {
  androidOpenedFiles,
  hasOpenedFilePlugin,
  OPENED_FILE_FRAGMENT,
  isFileAddress,
  openedFileFragmentOf,
  openedFileLinkOf,
  tauriOpenedFiles,
  type OpenedFiles,
} from "./opened-file.js";

/** The desktop app's link scheme (`src-tauri/tauri.conf.json`, `plugins.deep-link`). */
export const APP_LINK_SCHEME = "marvelchampions";

const FRAGMENT = /^#(replay|watch|join|receive|link|account)=[^#\s]+$/;
const GAME_HOST = new URL(GAME_URL).host;

/**
 * The game fragment a link carries (`#replay=<id>`), or null for a link that names nothing the game opens:
 *  - `marvelchampions://replay/<id>` (and `watch`, `receive`, `link`, `account`), or `marvelchampions://open#replay=<id>`;
 *  - the game's own address with a game fragment (`https://marvel.champions-digital-game.com/#replay=<id>`);
 *  - a replay file the shell was handed (`openedFileLinkOf`), as `#openfile=<token>`.
 */
export function gameFragmentOf(link: string): string | null {
  const openedFile = openedFileFragmentOf(link);
  if (openedFile) return openedFile;
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  if (url.protocol === `${APP_LINK_SCHEME}:`) {
    if (FRAGMENT.test(url.hash)) return url.hash;
    // `marvelchampions://replay/<id>`: the kind is the host, the value the first path part.
    const kind = url.host;
    const value = url.pathname.replace(/^\/+/, "").split("/")[0] ?? "";
    // A room or a live game on a self-hosted server names it in the query (#1456).
    const server = kind === "join" || kind === "watch" ? url.searchParams.get("server") : null;
    const fragment = `#${kind}=${value}${server !== null ? `&server=${encodeURIComponent(server)}` : ""}`;
    return value && FRAGMENT.test(fragment) ? fragment : null;
  }
  if (url.protocol === "https:" && url.host === GAME_HOST && FRAGMENT.test(url.hash)) return url.hash;
  return null;
}

const serverQuery = (server: string | null): string => (server ? `?server=${encodeURIComponent(server)}` : "");

/** The desktop app's link for a live game (issue #876); `server`: the self-hosted server it is on (#1456). */
export function appWatchLinkOf(roomId: string, server: string | null = null): string {
  return `${APP_LINK_SCHEME}://watch/${encodeURIComponent(roomId)}${serverQuery(server)}`;
}

/** The desktop app's link for a room (#880); `server`: the self-hosted server it is on (#1456). */
export function appJoinLinkOf(code: string, server: string | null = null): string {
  return `${APP_LINK_SCHEME}://join/${encodeURIComponent(code)}${serverQuery(server)}`;
}

/** The link that takes a sign-in's code from the website back to the app that asked (issue #1482). */
export function appCodeLinkOf(code: string): string {
  return `${APP_LINK_SCHEME}://account/${encodeURIComponent(code)}`;
}

const APP_CODE_TAKEN_KEY = "mc-app-code-taken";
const ACCOUNT_FRAGMENT = "#account=";

/**
 * The Account page took the sign-in code off the address. It works once, so the same link delivered again (a second
 * press on the website, a shell that repeats its launch link) must not start the page over while it is being redeemed.
 */
export function noteAppCodeTaken(code: string): void {
  try {
    globalThis.sessionStorage?.setItem(APP_CODE_TAKEN_KEY, code);
  } catch {
    // Without storage a repeated link starts the page again; the player signs in once more.
  }
}

/** The service has not used the code up, so it may still work: its link opens again. */
export function forgetAppCodeTaken(): void {
  try {
    globalThis.sessionStorage?.removeItem(APP_CODE_TAKEN_KEY);
  } catch {
    // Without storage nothing was noted.
  }
}

function appCodeTaken(fragment: string): boolean {
  if (!fragment.startsWith(ACCOUNT_FRAGMENT)) return false;
  try {
    return globalThis.sessionStorage?.getItem(APP_CODE_TAKEN_KEY) === fragment.slice(ACCOUNT_FRAGMENT.length);
  } catch {
    return false;
  }
}

/**
 * Opens the app from the website's "Return to the game" press. A phone needs a real navigation (its browsers ignore a
 * scheme in a frame) and stays on the page when no app answers; a desktop browser goes through `launchAppLink`, so one
 * with no app for the scheme keeps the page, and the code to type, on the screen. Call it straight from the press.
 */
export function returnToApp(
  link: string,
  userAgent: string = globalThis.navigator?.userAgent ?? "",
  touchPoints: number = globalThis.navigator?.maxTouchPoints ?? 0,
  go: (link: string) => void = (to) => globalThis.location.assign(to),
  launch: (link: string) => void = (to) => launchAppLink(to),
): void {
  // iPadOS Safari reads as a Mac; no Mac has a touch screen. An Android tablet asking for desktop sites (Chrome's
  // default on a large one) reads as Linux: a real navigation is safe there too, as Chrome stays on the page when no app
  // answers. Firefox shows an error page instead, so a Linux one keeps the frame.
  const disguised =
    touchPoints > 1 && (/Macintosh/i.test(userAgent) || (/X11; Linux/i.test(userAgent) && !/Firefox/i.test(userAgent)));
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent) || disguised;
  (mobile ? go : launch)(link);
}

/** The desktop app's link for a shared replay, for the web version's "Open in the desktop app". */
export function appReplayLinkOf(id: string): string {
  return `${APP_LINK_SCHEME}://replay/${encodeURIComponent(id)}`;
}

/**
 * Hands `link` to the system from the web version without leaving the page: through a hidden frame, so a browser with
 * no app for the scheme (Firefox shows an error page for one) leaves the game, and the replay loading in it, alone.
 */
export function launchAppLink(link: string, doc: Document = document): void {
  const frame = doc.createElement("iframe");
  frame.style.display = "none";
  frame.src = link;
  doc.body.append(frame);
  setTimeout(() => frame.remove(), 3000);
}

/**
 * Whether to offer "Open in the desktop app": the web version on a desktop browser. Not in an app (it is the app), and
 * not on a phone or tablet, which has no desktop app to open. Nor on the beta site (`build-channel.ts`): the desktop
 * app is a release, so a beta room, live game or replay would only meet a build mismatch there.
 */
export function offersDesktopApp(
  platform: Platform = detectPlatform(),
  userAgent: string = globalThis.navigator?.userAgent ?? "",
  touchPoints: number = globalThis.navigator?.maxTouchPoints ?? 0,
  channel: BuildChannel = buildChannel(),
): boolean {
  if (channel === "beta") return false;
  if (platform !== "web" || /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent)) return false;
  // iPadOS Safari reads as a Mac by default ("Macintosh … Safari"); no Mac has a touch screen.
  if (/Macintosh/i.test(userAgent) && touchPoints > 1) return false;
  return true;
}

/**
 * Screens where starting the page again would lose something the player has not saved yet: a deck being built, a
 * game or campaign being set up, save data being moved. A link that arrives on one waits until the player leaves it.
 */
export const RELOAD_UNSAFE_SCENES: readonly string[] = [
  "DeckBuilder",
  // Deck check stops the screen it was opened from and carries its work: an unsaved deck from the deck builder, or a
  // Take your seats setup in progress.
  "DeckCheck",
  "Decks",
  "ScenarioSelect",
  "Seats",
  // A room's screens hold a live connection and the host's table: a link that arrives waits.
  "Online",
  "RoomLobby",
  "Setup",
  "SetupDeal",
  "CampaignRoster",
  "CampaignMarket",
  "CampaignDeckEdit",
  "CampaignFrozenDeck",
  "CivilWarBuilder",
  "SaveDataOverlay",
  "SyncDataOverlay",
];

/** Whether none of `activeKeys` is a screen that a reload would lose work on. */
export function reloadIsSafe(activeKeys: readonly string[]): boolean {
  return !activeKeys.some((key) => RELOAD_UNSAFE_SCENES.includes(key));
}

/** Where this device stands with online rooms and games, for `reloadCheck`. */
export interface GamePlace {
  readonly inRoom: boolean;
  /** It has been in a room since the page started. */
  readonly hadRoom: boolean;
  /** A single-player game is on the address, so it is saved and picked up again after a reload. */
  readonly ownGame: boolean;
}

/**
 * Whether the page may start again to open a link's fragment: on a screen that loses nothing by it and, for an opened
 * file, not out of an online game. That holds after the room closes too, for as long as its game is on the screen: what
 * can be kept of it is only then being saved (`scenes/room-notice-watch.ts`).
 */
export function reloadCheck(fragment: string, activeKeys: readonly string[], place: GamePlace): boolean {
  if (fragment.startsWith(OPENED_FILE_FRAGMENT)) {
    if (place.inRoom) return false;
    const gameUp = activeKeys.some((key) => IN_GAME_SCENES.has(key)) && !activeKeys.includes(REPLAY_SCENE);
    if (place.hadRoom && !place.ownGame && gameUp) return false;
  }
  return reloadIsSafe(activeKeys);
}

/** Up over the board while it shows a replay, which is no game in progress. */
const REPLAY_SCENE = "ReplayTransportOverlay";

/** What the shells answer: the link the app started with, and a way to hear the ones that come later. */
export interface AppLinkSource {
  readonly launchLinks: () => Promise<readonly string[]>;
  readonly listen: (onLink: (link: string) => void) => void;
}

/** `source` with the replay files the shell is handed among its links. A file waiting to be read comes first. */
export function withOpenedFiles(source: AppLinkSource, files: OpenedFiles): AppLinkSource {
  return {
    launchLinks: async () => {
      const [file, links] = await Promise.all([files.pending().catch(() => null), source.launchLinks()]);
      return file === null ? links : [openedFileLinkOf(file), ...links];
    },
    listen: (onLink) => {
      source.listen(onLink);
      void files.listen((token) => onLink(openedFileLinkOf(token))).catch(() => undefined);
    },
  };
}

async function tauriSource(): Promise<AppLinkSource> {
  const { getCurrent, onOpenUrl } = await import("@tauri-apps/plugin-deep-link");
  const links: AppLinkSource = {
    launchLinks: async () => (await getCurrent()) ?? [],
    listen: (onLink) => void onOpenUrl((urls) => urls.forEach(onLink)),
  };
  return withOpenedFiles(links, await tauriOpenedFiles());
}

async function capacitorSource(): Promise<AppLinkSource> {
  const { App } = await import("@capacitor/app");
  const android = hasOpenedFilePlugin();
  // iOS reports an opened file as a link to it; Android's own plugin hands over its files.
  const linkOf = (url: string): string => (!android && isFileAddress(url) ? openedFileLinkOf(url) : url);
  const links: AppLinkSource = {
    launchLinks: async () => {
      const launch = await App.getLaunchUrl();
      return launch?.url ? [linkOf(launch.url)] : [];
    },
    listen: (onLink) => void App.addListener("appUrlOpen", (event) => onLink(linkOf(event.url))),
  };
  return android ? withOpenedFiles(links, await androidOpenedFiles()) : links;
}

/**
 * Whether the Android or iOS app build has the App plugin (`@capacitor/app`): the native bridge lists its plugins
 * (`Capacitor.PluginHeaders`) before any page script runs. An APK built before it has none, and then `@capacitor/core`
 * is not loaded at launch for it (as `platform/power-saving.ts` does for its plugin).
 */
export function hasAppPlugin(global: object = globalThis): boolean {
  const headers = (global as { Capacitor?: { PluginHeaders?: readonly { name?: string }[] } }).Capacitor?.PluginHeaders;
  return headers?.some((header) => header.name === "App") ?? false;
}

function sourceFor(platform: Platform): Promise<AppLinkSource> | null {
  if (platform === "tauri") return tauriSource();
  if (platform === "capacitor" && hasAppPlugin()) return capacitorSource();
  return null;
}

export interface AppLinkLocation {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
  reload(): void;
}

/** Where the links the shell has handed over are kept for this run of the app (session storage). */
export interface LaunchLinkMemory {
  has(link: string): boolean;
  add(links: readonly string[]): void;
}

const LAUNCH_LINKS_KEY = "mc-app-launch-links";

const sessionMemory: LaunchLinkMemory = {
  has: (link) => {
    try {
      return rememberedLinks().includes(link);
    } catch {
      return false;
    }
  },
  add: (links) => {
    try {
      const all = [...new Set([...rememberedLinks(), ...links])];
      globalThis.sessionStorage?.setItem(LAUNCH_LINKS_KEY, JSON.stringify(all));
    } catch {
      // Without storage a reload may open the launch link again; nothing worse.
    }
  },
};

function rememberedLinks(): readonly string[] {
  return JSON.parse(globalThis.sessionStorage?.getItem(LAUNCH_LINKS_KEY) ?? "[]") as string[];
}

export interface AppLinkHistory {
  readonly state: unknown;
  replaceState(data: unknown, unused: string, url: string): void;
}

/** Puts `fragment` on the address, where Boot and Title read it. */
function putOnAddress(fragment: string, location: AppLinkLocation, history: AppLinkHistory): void {
  history.replaceState(history.state, "", `${location.pathname}${location.search}${fragment}`);
}

/**
 * The installed app's link handling, started before the game (`main.ts`): resolves once a link the app was started
 * with is on the address (or at once, on the web or with none), never later than `maxWaitMs`, so a slow shell never
 * holds the game back (a launch link that comes later still opens). Later links reload the page with theirs, once the
 * screen is one that loses nothing by it (`canReload`). The shells keep answering the launch link for as long
 * as the app runs, so it is opened once (`memory`), not again on every reload.
 */
export async function startAppLinks(
  source: Promise<AppLinkSource> | null = sourceFor(detectPlatform()),
  location: AppLinkLocation = globalThis.location,
  history: AppLinkHistory = globalThis.history,
  maxWaitMs = 600,
  memory: LaunchLinkMemory = sessionMemory,
  canReload: (fragment: string) => boolean = () => true,
): Promise<void> {
  if (!source) return;
  let started = false;
  let placed = false;
  let waiting: ReturnType<typeof setInterval> | null = null;
  // After the game has started, the page starts again to open a link, but only on a screen that loses nothing by it
  // (`canReload`: not the deck builder or a setup half filled in); until then the link waits on the address.
  let latest = "";
  const reloadWhenSafe = (): void => {
    if (canReload(latest)) return location.reload();
    if (waiting !== null) return;
    waiting = setInterval(() => {
      // The player opened Account meanwhile, which read the code off the address itself.
      const taken = appCodeTaken(latest);
      if (!taken && !canReload(latest)) return;
      if (waiting !== null) clearInterval(waiting);
      waiting = null;
      if (!taken) location.reload();
    }, 1000);
  };
  const open = (fragment: string): void => {
    if (appCodeTaken(fragment)) return;
    latest = fragment;
    putOnAddress(fragment, location, history);
    placed = true;
    if (started) reloadWhenSafe();
  };
  const atLaunch = (async () => {
    const shell = await source;
    shell.listen((link) => {
      const fragment = gameFragmentOf(link);
      if (!fragment) return;
      memory.add([link]);
      open(fragment);
    });
    const links = (await shell.launchLinks()).filter((link) => gameFragmentOf(link) !== null);
    // One the page has not heard of yet: the app started with it, or it came while the page was starting again, and is
    // newer than what is on the address. The others have had their turn, or gave way to a newer one.
    const launch = links.find((link) => !memory.has(link));
    // Opened, or passed over for a newer link or an opened file: either way not again after a reload.
    memory.add(links);
    if (!launch || placed) return;
    // Late (a slow shell answered after the game started): it still opens, as a later link does.
    open(gameFragmentOf(launch)!);
  })().catch(() => undefined);
  await Promise.race([atLaunch, new Promise((resolve) => setTimeout(resolve, maxWaitMs))]);
  started = true;
}
