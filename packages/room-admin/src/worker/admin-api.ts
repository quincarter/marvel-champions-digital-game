/** The admin port, as the worker calls it. The session is a cookie no script can read, so there is nothing to keep here. */
import { type RoomBranding, type RoomPicture, roomBrandingOf } from "@mc/sync-worker/room-branding";
import {
  type AdminAddressTest,
  type AdminBackups,
  type AdminBackupsChange,
  type AdminBlock,
  type AdminChatLine,
  type AdminChatLineRef,
  type AdminLogEntry,
  type AdminOverview,
  type AdminRoomChange,
  type AdminRoom,
  type AdminServerName,
  type AdminMe,
  type AdminRemoval,
  type AdminRestore,
  type AdminStorage,
  type AdminRole,
  type AdminUser,
  type AdminSettings,
  type AdminSettingsChange,
  type AdminStoreMod,
  UNATTENDED_HEADER,
} from "../api/admin-api.types.js";

const TIMEOUT_MS = 15_000;
/** The address test itself takes up to 15 seconds, so it gets a little longer than that. */
const TEST_TIMEOUT_MS = 25_000;
/** A picture of a few megabytes, from a phone on a slow connection. */
const PICTURE_TIMEOUT_MS = 60_000;
/** Every room there is, written to a disk that may be slow; and a backup on its way over a slow connection. */
const BACKUP_TIMEOUT_MS = 5 * 60_000;
const RESTORE_TIMEOUT_MS = 60 * 60_000;

/** The room's id comes from the page's address, so it can be anything. */
const roomPath = (room: string): string => `/api/rooms/${encodeURIComponent(room)}`;

const userPath = (name: string): string => `/api/users/${encodeURIComponent(name)}`;

/** What adding a user, or giving them a new password, answers. */
export interface AdminOneTimePassword {
  readonly user: AdminUser;
  readonly password: string;
}

/** What is sent as it is, not as JSON: a picture's bytes or a file, with their type. */
export interface RawBody {
  readonly bytes: Uint8Array | Blob;
  readonly type: string;
}

/** The server answered, and said no. */
export class Refusal extends Error {
  constructor(
    readonly status: number,
    readonly reason: string,
    /** Seconds it asked to be left alone for. */
    readonly retryAfter: number,
  ) {
    super(reason);
  }
}

/** The server did not answer, or something else answered in its place. */
export class NoAnswer extends Error {}

export type Fetch = (path: string, init: RequestInit) => Promise<Response>;

export class AdminApi {
  readonly #fetch: Fetch;
  readonly #now: () => number;
  #skew = 0;
  /** Whether the questions asked now come from the page alone, with nobody having done anything since the last ones. */
  unattended = false;

  constructor(fetch: Fetch, now: () => number) {
    this.#fetch = fetch;
    this.#now = now;
  }

  /** The server's clock: every time it reports is by that one, and a phone's can be minutes off. */
  serverNow(): number {
    return this.#now() + this.#skew;
  }

  async #call<T>(
    method: string,
    path: string,
    signal?: AbortSignal,
    body?: object | RawBody,
    timeoutMs = TIMEOUT_MS,
  ): Promise<T> {
    const timeout = AbortSignal.timeout(timeoutMs);
    const raw = body && "bytes" in body ? body : undefined;
    let response: Response;
    let answer: unknown;
    try {
      response = await this.#fetch(path, {
        method,
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        // A change must be JSON, body or not: the server refuses anything a plain form could send.
        headers: {
          ...(method === "GET" ? {} : { "Content-Type": raw ? raw.type : "application/json" }),
          ...(this.unattended ? { [UNATTENDED_HEADER]: "1" } : {}),
        },
        ...(raw ? { body: raw.bytes as BodyInit } : body ? { body: JSON.stringify(body) } : {}),
      });
      answer = response.status === 204 ? null : await response.json();
    } catch (error) {
      throw new NoAnswer(String(error));
    }
    const date = Date.parse(response.headers.get("date") ?? "");
    // The header has whole seconds, so a small difference is only rounding.
    if (Number.isFinite(date)) this.#skew = Math.abs(date - this.#now()) < 2_000 ? 0 : date - this.#now();
    if (response.ok) return answer as T;
    const reason = (answer as { reason?: unknown } | null)?.reason;
    const retry = Number(response.headers.get("retry-after"));
    throw new Refusal(response.status, typeof reason === "string" ? reason : "", Number.isFinite(retry) ? retry : 0);
  }

  server(signal?: AbortSignal): Promise<AdminServerName> {
    return this.#call("GET", "/api/server", signal);
  }
  async me(signal?: AbortSignal): Promise<AdminMe> {
    return (await this.#call<{ user: AdminMe }>("GET", "/api/me", signal)).user;
  }
  overview(signal?: AbortSignal): Promise<AdminOverview> {
    return this.#call("GET", "/api/overview", signal);
  }
  async rooms(signal?: AbortSignal): Promise<readonly AdminRoom[]> {
    return (await this.#call<{ rooms: AdminRoom[] }>("GET", "/api/rooms", signal)).rooms;
  }
  /** Null once the room is gone. */
  async chat(room: string, signal?: AbortSignal): Promise<readonly AdminChatLine[] | null> {
    try {
      return (await this.#call<{ lines: AdminChatLine[] }>("GET", `${roomPath(room)}/chat`, signal)).lines;
    } catch (error) {
      if (error instanceof Refusal && error.status === 404) return null;
      throw error;
    }
  }
  async blocks(signal?: AbortSignal): Promise<readonly AdminBlock[]> {
    return (await this.#call<{ blocks: AdminBlock[] }>("GET", "/api/blocks", signal)).blocks;
  }
  async removePerson(room: string, removal: AdminRemoval): Promise<void> {
    await this.#call("POST", `${roomPath(room)}/people/remove`, undefined, removal);
  }
  async removeChatLine(room: string, line: AdminChatLineRef): Promise<void> {
    await this.#call("POST", `${roomPath(room)}/chat/remove`, undefined, line);
  }
  async closeRoom(room: string): Promise<void> {
    await this.#call("DELETE", roomPath(room));
  }
  /** A new name or password; 409 `no-code` for a room without a code, 404 once it has closed. */
  async changeRoom(room: string, change: AdminRoomChange): Promise<void> {
    await this.#call("PATCH", roomPath(room), undefined, change);
  }
  async unblock(id: number): Promise<void> {
    await this.#call("DELETE", `/api/blocks/${id}`);
  }
  async log(signal?: AbortSignal): Promise<readonly AdminLogEntry[]> {
    return (await this.#call<{ entries: AdminLogEntry[] }>("GET", "/api/log", signal)).entries;
  }
  settings(signal?: AbortSignal): Promise<AdminSettings> {
    return this.#call("GET", "/api/settings", signal);
  }
  /** What is in the mod store; refused while the server can't read it. */
  async mods(signal?: AbortSignal): Promise<readonly AdminStoreMod[]> {
    return (await this.#call<{ mods: AdminStoreMod[] }>("GET", "/api/mods", signal)).mods;
  }
  changeSettings(change: AdminSettingsChange): Promise<AdminSettings> {
    return this.#call("PATCH", "/api/settings", undefined, change);
  }
  /** The server tries the saved address from where it is; it answers 409 with none saved, or while another test runs. */
  testAddress(signal?: AbortSignal): Promise<AdminAddressTest> {
    return this.#call("POST", "/api/network/test", signal, undefined, TEST_TIMEOUT_MS);
  }
  async setPicture(picture: RoomPicture, bytes: Uint8Array, type: string, signal?: AbortSignal): Promise<RoomBranding> {
    const answer = await this.#call<{ branding: unknown }>(
      "PUT",
      `/api/branding/${picture}`,
      signal,
      { bytes, type },
      PICTURE_TIMEOUT_MS,
    );
    return roomBrandingOf(answer.branding);
  }
  async removePicture(picture: RoomPicture, signal?: AbortSignal): Promise<RoomBranding> {
    const answer = await this.#call<{ branding: unknown }>("DELETE", `/api/branding/${picture}`, signal);
    return roomBrandingOf(answer.branding);
  }
  storage(signal?: AbortSignal): Promise<AdminStorage> {
    return this.#call("GET", "/api/storage", signal);
  }
  async backUp(signal?: AbortSignal): Promise<void> {
    await this.#call("POST", "/api/backups", signal, undefined, BACKUP_TIMEOUT_MS);
  }
  changeBackups(change: AdminBackupsChange): Promise<AdminBackups> {
    return this.#call("PATCH", "/api/backups", undefined, change);
  }
  /** Sends a backup to restore from. The server reads it and keeps it ready; the rooms stay as they are. */
  readRestore(file: Blob, signal?: AbortSignal): Promise<AdminRestore> {
    const body = { bytes: file, type: "application/octet-stream" };
    return this.#call("PUT", "/api/restore", signal, body, RESTORE_TIMEOUT_MS);
  }
  /** Puts it in place of every room. `rooms`: the ones the owner was told are erased. */
  async restore(id: string, rooms: readonly string[]): Promise<void> {
    await this.#call("POST", `/api/restore/${id}`, undefined, { rooms }, BACKUP_TIMEOUT_MS);
  }
  async dropRestore(id: string): Promise<void> {
    await this.#call("DELETE", `/api/restore/${id}`);
  }
  async users(signal?: AbortSignal): Promise<readonly AdminUser[]> {
    return (await this.#call<{ users: AdminUser[] }>("GET", "/api/users", signal)).users;
  }
  /** `password` is the one-time one, told this once. */
  addUser(name: string, role: AdminRole): Promise<AdminOneTimePassword> {
    return this.#call("POST", "/api/users", undefined, { name, role });
  }
  async changeUser(name: string, change: { readonly role?: AdminRole; readonly disabled?: boolean }): Promise<void> {
    await this.#call("PATCH", userPath(name), undefined, change);
  }
  async removeUser(name: string): Promise<void> {
    await this.#call("DELETE", userPath(name));
  }
  resetPassword(name: string): Promise<AdminOneTimePassword> {
    return this.#call("POST", `${userPath(name)}/password`);
  }
  /** Your own, which asks for the one you have. */
  async changePassword(current: string, next: string): Promise<void> {
    await this.#call("POST", "/api/password", undefined, { current, next });
  }
  async signIn(name: string, password: string): Promise<AdminMe> {
    return (await this.#call<{ user: AdminMe }>("POST", "/api/sign-in", undefined, { name, password })).user;
  }
  async choosePassword(next: string): Promise<AdminMe> {
    return (await this.#call<{ user: AdminMe }>("POST", "/api/password", undefined, { next })).user;
  }
  async signOut(): Promise<void> {
    await this.#call("POST", "/api/sign-out");
  }
}
