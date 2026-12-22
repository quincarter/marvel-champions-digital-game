/**
 * LAN games (issue #956): rooms other players host on the same network, with no internet and no password.
 *
 * A host's desktop app runs a small room server (`src-tauri/src/lan.rs`); from there on a LAN room is a room like any
 * other, on that server. Other games find it by asking the network (`@mc/sync-worker/lan-protocol`): the desktop app and
 * the Android app can. A browser page and the iPhone app can't: they join by the room's link or QR code. The saved room
 * server never moves.
 *
 * The same question finds a self-hosted room server on the network (#1454, "Find on home network" in its admin panel).
 * It is no LAN game: it has a password, and using it is the player's room server setting.
 */
import {
  LAN_DISCOVERY_PORT,
  LAN_PROBE,
  parseHomeServerAnnouncement,
  parseLanAnnouncement,
  type LanAnnouncement,
} from "@mc/sync-worker/lan-protocol";
import { ROOM_PROTOCOL_VERSION, type LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import { onOwnNetwork } from "../live/own-network.js";
import { liveRoomsSocketDeps, watchLiveRooms } from "./live-rooms-socket.js";
import type { LiveRoomsPoll } from "./live-rooms.js";
import { allowLocalNetwork } from "./local-network.js";
import { detectPlatform } from "./platform.js";
import { hostsRoomOn } from "./recent-rooms.js";
import { onRoomState } from "./room.js";

/** A room on this network, and the server it is on. */
export interface LanRoom extends LiveRoomEntry {
  readonly url: string;
}

/** A self-hosted room server on this network. */
export interface HomeServer {
  readonly name: string;
  readonly url: string;
  /** Every address it has here, `url` among them. */
  readonly urls: readonly string[];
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
/** So that one computer saying it is many servers does not hide the others. */
const LAN_SERVERS_PER_ADDRESS = 2;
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
  misses: number;
}

interface FoundGames extends Found {
  readonly source: LiveRoomsPoll;
  rooms: LiveRoomEntry[];
}

interface FoundHome extends Found {
  url: string;
  urls: readonly string[];
  name: string;
}

interface Heard<Said> {
  readonly urls: string[];
  /** What the answer from each of `urls` said. */
  readonly from: Map<string, Said>;
}

/** One address per server: this computer's own server answers on `127.0.0.1` too, which is no use in a link. */
function serversIn<Said extends LanAnnouncement>(
  answers: readonly LanAnswer[],
  parse: (text: string) => Said | null,
): Map<string, Heard<Said>> {
  const servers = new Map<string, Heard<Said>>();
  for (const { address, text } of answers) {
    const said = parse(text);
    if (!said || said.protocol !== ROOM_PROTOCOL_VERSION) continue;
    const at = `http://${address}:${said.port}`;
    // False, too, for an IPv6 address, which is no URL as it comes.
    if (!onOwnNetwork(at)) continue;
    // As an address is saved: without port 80, which goes without saying.
    const url = new URL(at).origin;
    const known = servers.get(said.id);
    known?.from.set(url, said);
    if (!known) servers.set(said.id, { urls: [url], from: new Map([[url, said]]) });
    else if (known.urls[0]!.startsWith("http://127.")) known.urls.unshift(url);
    else known.urls.push(url);
  }
  return servers;
}

/** Takes one round of answers: drops the servers that are gone (true when there were any) and adds the new ones. */
function follow<Said extends LanAnnouncement>(
  found: ReadonlyMap<string, Found>,
  servers: ReturnType<typeof serversIn<Said>>,
  add: (id: string, url: string, said: Said) => void,
  drop: (id: string) => void,
): boolean {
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
  for (const [id, { urls, from }] of servers) {
    if (found.has(id) || found.size >= LAN_SERVERS_MAX) continue;
    const { hostname } = new URL(urls[0]!);
    const there = [...found.values()].filter(({ url }) => new URL(url).hostname === hostname).length;
    if (there < LAN_SERVERS_PER_ADDRESS) add(id, urls[0]!, from.get(urls[0]!)!);
  }
  return gone;
}

/**
 * Looks for LAN games until stopped, and says every room on every server found, each time that changes. `onHomes` hears
 * of the self-hosted servers there in the same way.
 */
export function watchLanRooms(
  onRooms: (rooms: LanRoom[]) => void,
  onHomes: (servers: HomeServer[]) => void,
  deps: LanWatchDeps = defaultWatchDeps,
): LiveRoomsPoll {
  const found = new Map<string, FoundGames>();
  const homes = new Map<string, FoundHome>();
  let toldHomes = "[]";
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
    if (follow(found, serversIn(answers, parseLanAnnouncement), add, drop)) tell();
    hearHomes(answers);
  };
  const hearHomes = (answers: readonly LanAnswer[]): void => {
    const servers = serversIn(answers, parseHomeServerAnnouncement);
    // The address is kept, and goes into links: one the others at home can use comes first, and takes over from one they
    // can't (a virtual machine's). Each answer speaks only for where it came from, so another machine with the server's
    // id (a copied data folder, or worse) can't move its row or rename it.
    for (const [id, { urls, from }] of servers) {
      const lists = (at: string, url: string): boolean =>
        from.get(at)?.addresses.includes(new URL(url).hostname) ?? false;
      const own = (url: string): boolean => lists(url, url);
      urls.sort((a, b) => Number(own(b)) - Number(own(a)));
      const home = homes.get(id);
      if (!home || own(home.url)) continue;
      home.url = urls.find((url) => lists(home.url, url)) ?? home.url;
    }
    follow(
      homes,
      servers,
      (id, url, { name }) => void homes.set(id, { url, urls: [url], name, misses: 0 }),
      (id) => void homes.delete(id),
    );
    for (const [id, home] of homes) {
      const from = servers.get(id)?.from;
      const said = from?.get(home.url);
      if (!from || !said) continue;
      home.name = said.name;
      const heard = [...from].filter(([, { addresses }]) => String(addresses) === String(said.addresses));
      const announced = said.addresses.map((address) => `http://${address}:${said.port}`).filter(onOwnNetwork);
      home.urls = [...new Set([...heard.map(([url]) => url), ...announced.map((url) => new URL(url).origin)])].sort();
    }
    // One row an address: a server started again with other data has a new id, and the old one isn't given up at once.
    const byUrl = new Map<string, FoundHome>();
    for (const home of homes.values()) {
      const other = byUrl.get(home.url);
      if (!other || home.misses < other.misses) byUrl.set(home.url, home);
    }
    const now = [...byUrl.values()]
      .map(({ name, url, urls }) => ({ name, url, urls }))
      .sort((a, b) => a.name.localeCompare(b.name));
    if (JSON.stringify(now) === toldHomes) return;
    toldHomes = JSON.stringify(now);
    onHomes(now);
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

let stopFollowing: (() => void) | null = null;
/** The last thing said to the app, which is told one thing at a time: a stop must not overtake the start after it. */
let told: Promise<unknown> = Promise.resolve();
/** Rises with each start asked for: what came before it may not stop the server it is for. */
let starts = 0;

export interface LanHostStart {
  /** The server's address on the network. */
  readonly url: string;
  /** Nobody is hosting on it after all. Does nothing once another start was asked for: that one decides. */
  readonly release: () => void;
}

/**
 * Starts this computer's LAN server, or finds it running, and answers with its address on the network. It goes again soon
 * after the player has left the room they host there, and with the app; a room they only stepped out of keeps it.
 */
export function startLanHost(): Promise<LanHostStart> {
  const start = ++starts;
  const starting = told.then(() => invoke<LanHost>("lan_host_start"));
  told = starting.catch(() => undefined);
  return starting.then((host) => {
    const url = host.addresses[0] ?? `http://127.0.0.1:${host.port}`;
    return { url, release: () => releaseLanHost(url, start) };
  });
}

/**
 * Nobody is hosting on `url` any more: its server goes soon, unless this device still has a room there or has asked for
 * the server again since `start`. The app counts the time, not the page, which may be reloaded meanwhile; a
 * `startLanHost` before it is up keeps the server.
 */
function releaseLanHost(url: string, start: number): void {
  if (start !== starts || hostsRoomOn(url)) return;
  told = told.then(() => invoke("lan_host_stop", { afterMs: LAN_STOP_DELAY_MS })).catch(() => undefined);
}

/** The player is entering a room they host on `url`: follows it to its end, then lets the server go. */
export function followLanHost(url: string): void {
  stopFollowing?.();
  const start = starts;
  let following = true;
  let off: (() => void) | null = null;
  stopFollowing = () => {
    following = false;
    off?.();
  };
  const stop = stopFollowing;
  off = onRoomState((state) => {
    if (!following) return;
    // On the way in a room has no server yet, and a host coming back after a reload is not its host yet. One that has
    // ended is still theirs to leave.
    if (state.role !== "none" && (state.server ?? url) === url) return;
    // Stepped out of it for now: the server stays until they are back and have left for good.
    if (hostsRoomOn(url)) return;
    stop();
    releaseLanHost(url, start);
  });
  if (!following) off();
}
