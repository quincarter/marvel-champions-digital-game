/**
 * LAN games (issue #956): rooms other players host on the same network, with no internet and no password.
 *
 * A host's desktop app runs a small room server (`src-tauri/src/lan.rs`); from there on a LAN room is a room like any
 * other, on that server. Other games find it by asking the network (`@mc/sync-worker/lan-protocol`): the desktop app and
 * the Android app can, a browser page and the iPhone app can't, and see nothing of this. The saved room server never moves.
 */
import {
  LAN_DISCOVERY_PORT,
  LAN_PROBE,
  parseLanAnnouncement,
  type LanAnnouncement,
} from "@mc/sync-worker/lan-protocol";
import { ROOM_PROTOCOL_VERSION, type LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import { onOwnNetwork } from "../live/own-network.js";
import { liveRoomsSocketDeps, watchLiveRooms } from "./live-rooms-socket.js";
import type { LiveRoomsPoll } from "./live-rooms.js";
import { allowLocalNetwork } from "./local-network.js";
import { detectPlatform } from "./platform.js";
import { isHostedRoom } from "./recent-rooms.js";
import { onRoomState } from "./room.js";

/** A room on this network, and the server it is on. */
export interface LanRoom extends LiveRoomEntry {
  readonly url: string;
}

interface LanAnswer {
  readonly address: string;
  readonly text: string;
}

/** What the desktop app says about the server it started (`lan.rs`'s `LanHost`). */
interface LanHost {
  readonly port: number;
  readonly addresses: readonly string[];
  readonly discovery: boolean;
}

/** The network is asked this often while Play online is open, and the answers are waited for this long. */
export const LAN_ASK_EVERY_MS = 2_000;
const LAN_ANSWER_MS = 900;
/** A server that stays silent this many times in a row is gone: one lost packet drops nobody's room. */
const LAN_MISSES = 3;
/** Each server found holds a socket open, and anything on the network can say it is one. */
const LAN_SERVERS_MAX = 8;
/** After a host leaves its room: time for "the host closed the room" to reach the others before their server goes. */
export const LAN_STOP_DELAY_MS = 5_000;

type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;
const invoke: Invoke = async (command, args) => (await import("@tauri-apps/api/core")).invoke(command, args);

interface LanPlugin {
  probe(options: { port: number; text: string; waitMs: number }): Promise<{ answers: LanAnswer[] }>;
}
let plugin: { readonly lan: LanPlugin } | null = null;

async function probe(): Promise<readonly LanAnswer[]> {
  const ask = { port: LAN_DISCOVERY_PORT, text: LAN_PROBE, waitMs: LAN_ANSWER_MS };
  if (detectPlatform() === "tauri") return invoke<LanAnswer[]>("lan_probe", ask);
  // Made once, and boxed: the plugin proxy answers every property, `then` included.
  const { registerPlugin } = await import("@capacitor/core");
  plugin ??= { lan: registerPlugin<LanPlugin>("LanDiscovery") };
  return (await plugin.lan.probe(ask)).answers;
}

/**
 * Android 17 asks the player before the app may use their network. Looking for games doesn't bring the question up by
 * itself (`prompt` false): the list offers to look instead. Any address on a home network stands for all of it.
 */
export const allowLan = (prompt: boolean): Promise<boolean> => allowLocalNetwork("http://192.168.0.1", prompt);

export interface LanWatchDeps {
  readonly probe: () => Promise<readonly LanAnswer[]>;
  /** Lists one server's rooms as they change. */
  readonly watchRooms: (url: string, onRooms: (rooms: LiveRoomEntry[]) => void) => LiveRoomsPoll;
  readonly hidden: () => boolean;
  readonly setTimer: (run: () => void, ms: number) => unknown;
  readonly clearTimer: (handle: unknown) => void;
}

const defaultWatchDeps: LanWatchDeps = {
  probe,
  watchRooms: (url, onRooms) =>
    watchLiveRooms(
      onRooms,
      liveRoomsSocketDeps(() => url),
    ),
  hidden: () => typeof document !== "undefined" && document.hidden,
  setTimer: (run, ms) => setTimeout(run, ms),
  clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

interface Found {
  readonly url: string;
  readonly source: LiveRoomsPoll;
  rooms: LiveRoomEntry[];
  misses: number;
}

/** One address per server: this computer's own server answers on `127.0.0.1` too, which is no use in a link. */
function serversIn(answers: readonly LanAnswer[]): Map<string, { readonly urls: string[] }> {
  const servers = new Map<string, { readonly urls: string[]; readonly said: LanAnnouncement }>();
  for (const { address, text } of answers) {
    const said = parseLanAnnouncement(text);
    if (!said || said.protocol !== ROOM_PROTOCOL_VERSION) continue;
    const url = `http://${address}:${said.port}`;
    if (!onOwnNetwork(url)) continue;
    const known = servers.get(said.id);
    if (!known) servers.set(said.id, { urls: [url], said });
    else if (known.urls[0]!.startsWith("http://127.")) known.urls.unshift(url);
    else known.urls.push(url);
  }
  return servers;
}

/** Looks for LAN games until stopped, and says every room on every server found, each time that changes. */
export function watchLanRooms(
  onRooms: (rooms: LanRoom[]) => void,
  deps: LanWatchDeps = defaultWatchDeps,
): LiveRoomsPoll {
  const found = new Map<string, Found>();
  let stopped = false;
  let asking = false;
  let timer: unknown = null;

  const tell = (): void => {
    if (stopped) return;
    const rooms = [...found.values()].flatMap(({ url, rooms }) => rooms.map((room) => ({ ...room, url })));
    onRooms(rooms.sort((a, b) => b.updatedAt - a.updatedAt));
  };
  const drop = (id: string): void => {
    found.get(id)?.source.stop();
    found.delete(id);
  };
  const add = (id: string, url: string): void => {
    const rooms = deps.watchRooms(url, (now) => {
      const server = found.get(id);
      if (!server || server.source !== rooms) return;
      server.rooms = now;
      tell();
    });
    found.set(id, { url, source: rooms, rooms: [], misses: 0 });
  };
  const heard = (answers: readonly LanAnswer[]): void => {
    const servers = serversIn(answers);
    let gone = false;
    for (const [id, server] of found) {
      const urls = servers.get(id)?.urls;
      if (urls?.includes(server.url)) server.misses = 0;
      else if (++server.misses >= LAN_MISSES) {
        // Silent, or now only at another address (the network changed): that one is taken up again below.
        drop(id);
        gone = true;
      }
    }
    for (const [id, { urls }] of servers) if (!found.has(id) && found.size < LAN_SERVERS_MAX) add(id, urls[0]!);
    if (gone) tell();
  };
  const ask = async (): Promise<void> => {
    timer = null;
    if (stopped || asking || deps.hidden()) return;
    asking = true;
    const answers = await deps.probe().catch(() => []);
    asking = false;
    if (stopped) return;
    heard(answers);
    timer = deps.setTimer(() => void ask(), LAN_ASK_EVERY_MS);
  };
  void ask();
  return {
    stop: () => {
      stopped = true;
      if (timer !== null) deps.clearTimer(timer);
      for (const id of [...found.keys()]) drop(id);
    },
    refresh: () => {
      if (stopped) return;
      for (const { source } of found.values()) source.refresh();
      if (timer !== null) deps.clearTimer(timer);
      void ask();
    },
  };
}

let stopping: ReturnType<typeof setTimeout> | null = null;
let stopFollowing: (() => void) | null = null;

/**
 * Starts this computer's LAN server, or finds it running, and answers with its address on the network. It goes again soon
 * after the player has left the room they host there, and with the app; a room they only stepped out of keeps it.
 */
export async function startLanHost(): Promise<string> {
  if (stopping !== null) clearTimeout(stopping);
  stopping = null;
  const host = await invoke<LanHost>("lan_host_start");
  return host.addresses[0] ?? `http://127.0.0.1:${host.port}`;
}

/** The player is entering a room they host on `url`: follows it to its end, then stops the server. */
export function followLanHost(url: string): void {
  stopFollowing?.();
  let code: string | null = null;
  stopFollowing = onRoomState((state) => {
    if (state.role === "host") {
      code = state.code ?? code;
      return;
    }
    if (code !== null && isHostedRoom(code, Date.now(), url)) return;
    stopFollowing?.();
    stopFollowing = null;
    stopping = setTimeout(() => {
      stopping = null;
      void invoke("lan_host_stop").catch(() => undefined);
    }, LAN_STOP_DELAY_MS);
  });
}
