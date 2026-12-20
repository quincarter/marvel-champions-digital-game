/**
 * The "Live now" directory (issue #880, the owner's option A). A room whose host opted in (`settings.listed`) publishes
 * one small entry here; `GET /rooms/live` reads the newest few. One `RoomDirectory` Durable Object instance holds every
 * entry in ONE storage row, so an upsert or a removal is one row written, a read writes nothing (an expired entry is
 * hidden on read, and an alarm drops them), and the alarm is set only when none is pending. Entries expire
 * `LIVE_ENTRY_TTL_MS` after their last publish; the room refreshes while it is open. Nothing here is personal: the host
 * name, mode, scenario and seat counts are what the room's lobby already shows everyone in it.
 */

import type { KeyValueStorage, WebSocketLike } from "./env.js";
import { LIVE_SOCKET_MAX, liveRoomsMessage, matchLiveRooms, type LiveMatchAsk } from "./room-directory-protocol.js";
import {
  LIVE_DIRECTORY_MAX,
  LIVE_ENTRY_TTL_MS,
  LIVE_LIST_MAX,
  LIVE_TEXT_MAX,
  LOBBY_CODE_LENGTH,
  liveExtras,
  type LiveRoomEntry,
} from "./room-protocol.js";

const ROW = "entries";

/** What a room sends; the directory stamps `updatedAt`. */
export type LiveRoomInput = Omit<LiveRoomEntry, "updatedAt">;

const clip = (text: string): string => [...text.replace(/\s+/g, " ").trim()].slice(0, LIVE_TEXT_MAX).join("");

/** Cleans an input from a room: null when it is not a usable entry. */
export function cleanLiveInput(v: unknown): LiveRoomInput | null {
  if (typeof v !== "object" || v === null) return null;
  const r = v as Record<string, unknown>;
  if (typeof r.code !== "string" || r.code.length !== LOBBY_CODE_LENGTH) return null;
  if (typeof r.host !== "string" || (r.mode !== "strict" && r.mode !== "host")) return null;
  const count = (x: unknown) => (typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 99 ? x : null);
  const taken = count(r.seatsTaken);
  const total = count(r.seatsTotal);
  if (taken === null || total === null || typeof r.started !== "boolean") return null;
  const host = clip(r.host);
  if (host === "") return null;
  const scenario = typeof r.scenario === "string" ? clip(r.scenario) : "";
  // A self-hosted server's admin may name a room and lock it (#1454); the official server's rooms never carry either.
  const name = typeof r.name === "string" ? clip(r.name) : "";
  return {
    code: r.code,
    host,
    mode: r.mode,
    ...(scenario ? { scenario } : {}),
    ...(name ? { name } : {}),
    ...(r.locked === true ? { locked: true as const } : {}),
    seatsTaken: taken,
    seatsTotal: total,
    started: r.started,
    ...liveExtras(r),
  };
}

/** The open live-list sockets: the cap, the snapshot a new one gets, and the broadcast of a changed list (#1392). */
export class LiveRoomSockets {
  constructor(
    private readonly open: () => readonly Pick<WebSocketLike, "send" | "close" | "deserializeAttachment">[],
  ) {}

  /** False at `LIVE_SOCKET_MAX` open sockets. */
  hasRoom(): boolean {
    return this.open().length < LIVE_SOCKET_MAX;
  }

  /** How many open sockets were accepted for this client address (kept in each socket's attachment). */
  countFor(ip: string): number {
    return this.open().filter((ws) => (ws.deserializeAttachment() as { ip?: string } | null)?.ip === ip).length;
  }

  /** Sends the whole list to one socket or, with no socket, to every open one. A socket that will not take it is closed. */
  send(rooms: readonly LiveRoomEntry[], only?: Pick<WebSocketLike, "send" | "close">): void {
    const text = JSON.stringify(liveRoomsMessage(rooms));
    for (const ws of only ? [only] : this.open()) {
      try {
        ws.send(text);
      } catch {
        try {
          ws.close(1011, "send failed");
        } catch {
          // Already closed.
        }
      }
    }
  }
}

export class RoomDirectoryLogic {
  /**
   * `onChange` gets the new visible list after any change to it; a refresh that only bumps `updatedAt` is not one.
   * `hidden`: the server does not list rooms right now (a self-hosted one whose owner turned Live now off, #1454). The
   * entries are kept, so the list is back as it was when it is turned on, but nobody is shown any.
   */
  constructor(
    private readonly storage: KeyValueStorage,
    private readonly onChange?: (rooms: LiveRoomEntry[]) => void | Promise<void>,
    private readonly hidden: () => boolean = () => false,
  ) {}

  private async changed(now: number): Promise<void> {
    if (this.onChange && !this.hidden()) await this.onChange(await this.list(now));
  }

  /** The visible list as text: codes, order and every visible field, never the refresh time. */
  private visible(list: readonly LiveRoomEntry[]): string {
    return JSON.stringify(
      list.map((e) => {
        const { updatedAt: _t, ...rest } = e;
        return Object.fromEntries(Object.entries(rest).sort(([a], [b]) => (a < b ? -1 : 1)));
      }),
    );
  }

  private async entries(): Promise<Record<string, LiveRoomEntry>> {
    return (await this.storage.get<Record<string, LiveRoomEntry>>(ROW)) ?? {};
  }

  /** Adds or replaces a room's entry: one row, plus the alarm when none is pending. Over the cap, the oldest go. */
  async upsert(input: LiveRoomInput, now: number): Promise<void> {
    const all = await this.entries();
    // The list only the newest LIVE_LIST_MAX show, so a refresh that moves an entry in or out of them is a change too.
    // An entry past its time but not yet dropped by the alarm is still on clients' screens, so `before` counts it: dropping
    // it here (the cleanup below) is then a change that gets broadcast, and the alarm has nothing left to detect.
    const before = this.onChange ? this.visible(this.newest(all, Number.NEGATIVE_INFINITY)) : "";
    all[input.code] = { ...input, updatedAt: now };
    const live = Object.values(all)
      .filter((e) => e.updatedAt + LIVE_ENTRY_TTL_MS > now)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, LIVE_DIRECTORY_MAX);
    const kept = Object.fromEntries(live.map((e) => [e.code, e]));
    await this.storage.put(ROW, kept);
    if ((await this.storage.getAlarm()) === null) await this.storage.setAlarm(now + LIVE_ENTRY_TTL_MS);
    if (this.onChange && this.visible(this.newest(kept, now)) !== before) await this.changed(now);
  }

  /** Takes a room's entry out. No write when it is not there. */
  async remove(code: string, now: number = Date.now()): Promise<void> {
    const all = await this.entries();
    if (!(code in all)) return;
    delete all[code];
    await this.storage.put(ROW, all);
    await this.changed(now);
  }

  /** The newest entries (at most `LIVE_LIST_MAX`), skipping any whose time has passed. Writes nothing. */
  async list(now: number): Promise<LiveRoomEntry[]> {
    if (this.hidden()) return [];
    return this.newest(await this.entries(), now);
  }

  /**
   * Quick match (#1599): the listed rooms that fit `ask`, best first, judged over every entry the directory holds (not
   * only the newest `LIVE_LIST_MAX`). Empty while the server lists nothing, as `list` is. Writes nothing.
   */
  async match(ask: LiveMatchAsk, now: number): Promise<LiveRoomEntry[]> {
    if (this.hidden()) return [];
    return matchLiveRooms(Object.values(await this.entries()), ask, now);
  }

  private newest(all: Record<string, LiveRoomEntry>, now: number): LiveRoomEntry[] {
    return Object.values(all)
      .filter((e) => e.updatedAt + LIVE_ENTRY_TTL_MS > now)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, LIVE_LIST_MAX);
  }

  /** The alarm: drops expired entries and sets the next alarm for the oldest left; the row goes when none is left. */
  async expire(now: number): Promise<void> {
    const all = await this.entries();
    const live = Object.values(all).filter((e) => e.updatedAt + LIVE_ENTRY_TTL_MS > now);
    if (live.length === 0) {
      await this.storage.deleteAll();
      if (Object.keys(all).length > 0) await this.changed(now);
      return;
    }
    const dropped = live.length !== Object.keys(all).length;
    if (dropped) {
      await this.storage.put(ROW, Object.fromEntries(live.map((e) => [e.code, e])));
    }
    await this.storage.setAlarm(Math.min(...live.map((e) => e.updatedAt)) + LIVE_ENTRY_TTL_MS);
    if (dropped) await this.changed(now);
  }
}
