/**
 * The room server setting on the main thread (issue #1395): which server hosting, joining, watching a room and Live
 * now use. The pure rules are in `live/room-server.ts`; this reads and writes the `roomServer` setting and tells the
 * live-room worker when it changes.
 */
import { LISTING_SERVER_ID } from "@mc/sync-worker/server-pass-protocol";
import { normalizeRoomServer } from "@mc/sync-worker/room-server-address";
import { onOwnNetwork } from "../live/own-network.js";
import { checkRoomServer, ROOM_SERVER_CHECK_MS, roomServiceUrlOf, type RoomServerCheck } from "../live/room-server.js";
import { keepRoomAccess, roomAccessHolds, signInToRoomServer, type RoomSignInFailure } from "../live/room-access.js";
import { fetchServerPass, serverPassVia, type ServerPassFailure } from "../sync/server-pass.js";
import { syncServiceUrl } from "../save-data/transfer-config.js";
import { appSession } from "../session.js";
import { inLiveRoom, liveStatus, postRoomServerChange } from "./live-watch.js";
import { hasLanPlugin } from "./lan-support.js";
import { allowLocalNetwork, needsBrowserLeave } from "./local-network.js";
import { detectPlatform } from "./platform.js";

/** The base URL rooms use now: the saved custom server, else the official one (null when this build has none). */
export function roomServiceUrl(): string | null {
  return roomServiceUrlOf(appSession().settings.roomServer, syncServiceUrl());
}

/** The saved custom server, or "" for the official one. */
export function roomServerSetting(): string {
  return appSession().settings.roomServer;
}

/** Whether rooms use a server the player chose rather than the official one. */
export function usesCustomRoomServer(): boolean {
  return roomServerSetting() !== "";
}

/** Whether the server can't change now: this device is in a room, or streaming a game to watchers on its link. */
export function roomServerLocked(): boolean {
  return inLiveRoom() || liveStatus().watchUrl !== null;
}

/**
 * Saves the room server ("" for the official one). Refused (false) while this device is in a room or streaming a game
 * to watchers (`roomServerLocked`): a reconnect would move them to the other server and break their links. The settings
 * screen says to leave the room first.
 */
export function setRoomServer(address: string): boolean {
  const kept = address === "" ? "" : (normalizeRoomServer(address) ?? "");
  const session = appSession();
  if (session.settings.roomServer === kept) return true;
  if (roomServerLocked()) return false;
  session.settings = { ...session.settings, roomServer: kept };
  postRoomServerChange(roomServiceUrl());
  return true;
}

/** Questions still up, by server, so two callers at once ask one. */
const localNetworkAsked = new Map<string, Promise<boolean>>();
/** Servers the player refused the app since it opened. */
const localNetworkRefused = new Set<string>();

function askLocalNetwork(url: string, prompt = true): Promise<boolean> {
  const asked = localNetworkAsked.get(url);
  if (asked) return asked;
  const answer = allowLocalNetwork(url, prompt).then((allowed) => {
    localNetworkAsked.delete(url);
    if (allowed) localNetworkRefused.delete(url);
    else localNetworkRefused.add(url);
    return allowed;
  });
  localNetworkAsked.set(url, answer);
  return answer;
}

/**
 * Where online play is about to use `server`: gets the player's leave to reach it where Android needs it, or null when
 * there is nothing to ask (the official server). False means refused, which explains a server that then doesn't answer;
 * it may still answer, through a VPN.
 *
 * Asked each time, since the phone may have come home, where the server is a local one, or the player may have allowed it
 * in the phone's settings. A refusal is not followed by the same question until the player checks the address again:
 * Android shows it only twice.
 */
export function roomServerLeave(server: string | null = roomServiceUrl()): Promise<boolean> | null {
  if (!server || server === syncServiceUrl()) return null;
  return askLocalNetwork(server, !localNetworkRefused.has(server));
}

/**
 * Whether a server answers at all, whatever it says. `no-cors`: the error page of a proxy whose room server is down lets no
 * page read it, and an ordinary request would fail as if nothing had answered.
 */
export async function roomServerAnswers(server: string): Promise<boolean> {
  try {
    await fetch(`${server}/health`, { mode: "no-cors", signal: AbortSignal.timeout(ROOM_SERVER_CHECK_MS) });
    return true;
  } catch {
    return false;
  }
}

/** Checks an address before it is saved: the server's name and version, or why it can't be used. */
export function checkRoomServerAddress(address: string): Promise<RoomServerCheck> {
  return checkRoomServer(address, {
    fetch: (url, init) => fetch(url, init),
    pageProtocol: typeof location === "undefined" ? "https:" : location.protocol,
    mixedContent: (url) => hasLanPlugin() || (detectPlatform() === "web" && needsBrowserLeave(url)),
    allowed: (url) => askLocalNetwork(url),
    answers: roomServerAnswers,
    entered: (url) => roomAccessHolds(url, (to, init) => fetch(to, init)),
    via: () => serverPassVia(localStorage),
  });
}

/**
 * What is at an address on this network: a LAN game's server (#956), which says it has no password, or something else.
 * `refused`: this app or browser may not look, because the player said no or because it never lets a page do that.
 */
export async function lanServerAt(address: string): Promise<"lan" | "other" | "refused"> {
  if (!onOwnNetwork(address)) return "other";
  const check = await checkRoomServerAddress(address);
  if (!check.ok) return check.reason === "local-network" || check.reason === "insecure" ? "refused" : "other";
  return check.info.open === true ? "lan" : "other";
}

/** Why the server was not entered. `storage`: this device could not keep the token. */
export type RoomEntryFailure = RoomSignInFailure | ServerPassFailure | "storage";

/**
 * Gives a self-hosted server its password, with a pass when it asks who the player is (`id`), and keeps the token it
 * answers with; why it did not work, or null.
 */
export async function enterRoomServer(url: string, password: string, id?: string): Promise<RoomEntryFailure | null> {
  // The listing's id is the official service's own, never a self-hosted server's: it gets no pass.
  if (id === LISTING_SERVER_ID) return "unconfirmed";
  const ask = (to: string, init: RequestInit) => fetch(to, init);
  const given =
    id === undefined
      ? null
      : await fetchServerPass(id, { storage: localStorage, service: syncServiceUrl(), fetch: ask });
  if (typeof given === "string") return given;
  const answer = await signInToRoomServer(url, password, ask, given?.pass);
  if (!answer.ok) return answer.reason;
  try {
    await keepRoomAccess(url, answer.token);
    return null;
  } catch {
    return "storage";
  }
}
