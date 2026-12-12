/**
 * The room server setting on the main thread (issue #1395): which server hosting, joining, watching a room and Live
 * now use. The pure rules are in `live/room-server.ts`; this reads and writes the `roomServer` setting and tells the
 * live-room worker when it changes.
 */
import { checkRoomServer, normalizeRoomServer, roomServiceUrlOf, type RoomServerCheck } from "../live/room-server.js";
import { keepRoomAccess, roomAccessHolds, signInToRoomServer, type RoomSignInFailure } from "../live/room-access.js";
import { syncServiceUrl } from "../save-data/transfer-config.js";
import { appSession } from "../session.js";
import { inLiveRoom, liveStatus, postRoomServerChange } from "./live-watch.js";
import { allowLocalNetwork } from "./local-network.js";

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

/** Servers the player was asked about since the game opened: whether the app may reach them on the local network. */
const localNetworkAnswers = new Map<string, Promise<boolean>>();

function askLocalNetwork(url: string): Promise<boolean> {
  const answer = allowLocalNetwork(url);
  localNetworkAnswers.set(url, answer);
  return answer;
}

/**
 * Where online play is about to use `server`: gets the player's leave to reach it where Android needs it, or null when
 * there is nothing to ask (the official server). False means refused, which explains a server that then doesn't answer;
 * it may still answer, through a VPN. A refusal is kept until the player checks the address again, since Android shows its
 * question only twice.
 */
export function roomServerLeave(server: string | null = roomServiceUrl()): Promise<boolean> | null {
  if (!server || server === syncServiceUrl()) return null;
  return localNetworkAnswers.get(server) ?? askLocalNetwork(server);
}

/** Checks an address before it is saved: the server's name and version, or why it can't be used. */
export function checkRoomServerAddress(address: string): Promise<RoomServerCheck> {
  return checkRoomServer(address, {
    fetch: (url, init) => fetch(url, init),
    pageProtocol: typeof location === "undefined" ? "https:" : location.protocol,
    allowed: askLocalNetwork,
    entered: (url) => roomAccessHolds(url, (to, init) => fetch(to, init)),
  });
}

/** Gives a self-hosted server its password and keeps the token it answers with; why it did not work, or null. */
export async function enterRoomServer(url: string, password: string): Promise<RoomSignInFailure | "storage" | null> {
  const answer = await signInToRoomServer(url, password, (to, init) => fetch(to, init));
  if (!answer.ok) return answer.reason;
  try {
    await keepRoomAccess(url, answer.token);
    return null;
  } catch {
    return "storage";
  }
}
