/**
 * The admin port (GitHub issue #1454): a second HTTP server beside the players' one, for the people who run this room
 * server. Players never reach it: it listens on its own port, on this machine only unless told otherwise.
 *
 * It serves the admin panel (`@mc/room-admin`, built into this server: `panel.ts`) and the JSON under `/api` the panel
 * reads, whose shapes are `@mc/room-admin/api`. Everything there but the server's name, its pictures and signing in needs a
 * session cookie:
 *
 *   GET    /api/server                          200 {name, branding}, as the game shows it
 *   GET    /api/branding/<logo|background>/<id> 200 the picture, also without a session, as the players' port serves it
 *   PUT    /api/branding/<logo|background>      200 {branding}: the body is the picture, PNG, JPEG or WebP (owners only);
 *                                               400 bad-picture, 413 too-large
 *   DELETE /api/branding/<logo|background>      200 {branding}                                  (owners only)
 *   POST   /api/sign-in {name, password}        200 {user: AdminMe}, and the cookie; 401; 429 with Retry-After
 *   POST   /api/sign-out                        204
 *   GET    /api/me                              200 {user: AdminMe}
 *   POST   /api/password {next, current?}       200 {user: AdminMe}; `current` is needed unless the password is a one-time one
 *   GET    /api/overview                        200 AdminOverview; `newer` for owners only
 *   GET    /api/rooms                           200 {rooms}: each with its seats and who is in it
 *   PATCH  /api/rooms/<id> AdminRoomChange      204, a new name and/or password for a room with a code; null takes it away;
 *                                               400 bad-request, 409 no-code (a watch room)
 *   DELETE /api/rooms/<id>                      204, the room is closed and everything it kept deleted
 *   POST   /api/rooms/<id>/people/remove AdminRemoval     200 AdminRemoved; 409 when there is no address to block
 *   GET    /api/rooms/<id>/chat                 200 {lines}, oldest first
 *   POST   /api/rooms/<id>/chat/remove AdminChatLineRef   204, for everyone
 *   GET    /api/blocks                          200 {blocks}, newest first
 *   DELETE /api/blocks/<id>                     204
 *   GET    /api/users                           200 {users}             (owners only, as is everything below)
 *   POST   /api/users {name, role}              201 {user, password}, the one-time password
 *   PATCH  /api/users/<name> {role?, disabled?} 200 {user}
 *   DELETE /api/users/<name>                    204
 *   POST   /api/users/<name>/password           200 {user, password}, a new one-time password
 *   GET    /api/log?before=<id>                 200 {entries}, newest first
 *   GET    /api/storage                         200 AdminStorage: the rooms with their sizes, and the backups
 *   POST   /api/backups                         201 AdminBackup, made now; 409 no-rooms, busy; 507 no-space
 *   PATCH  /api/backups AdminBackupsChange      200 AdminBackups
 *   GET    /api/backups/<id>                    200 the file, as a download
 *   PUT    /api/restore                         200 AdminRestore: the body is a backup (application/octet-stream), which is read
 *                                               and kept ready; 400 not-a-backup, newer-backup, other-server, damaged; 409
 *                                               busy; 507 no-space
 *   POST   /api/restore/<id> AdminRestoreYes    204, every room is replaced by the backup's; 409 rooms-changed when one is open
 *                                               that the body doesn't name, restore-over when the backup is no longer ready
 *   DELETE /api/restore/<id>                    204, the backup is not restored after all
 *   GET    /api/settings                        200 AdminSettings
 *   PATCH  /api/settings AdminSettingsChange    200 AdminSettings; works at once, and a new password asks every player
 *   GET    /api/mods                            200 {mods: AdminStoreMod[]}, what is in the mod store; 502 no-store when it
 *                                               can't be read
 *
 * A session ends after a day without use. A question sent with `X-Admin-Unattended` is the panel's own, not a use.
 *
 * An error is `{reason}`. Someone whose password is still a one-time one gets 403 `change-password` everywhere but
 * `me`, `password` and `sign-out`.
 *
 * Against other web pages open in the same browser: the cookie is `SameSite=Strict` and unreadable to scripts, no CORS
 * header is ever sent, and a change must be JSON, a picture or a backup and, when the browser names an origin, come from this one.
 */

import { createReadStream } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { pipeline } from "node:stream";
import type { RoomServer } from "../server.js";
import {
  type AdminAction,
  type AdminAddressTest,
  type AdminBackupsChange,
  type AdminChatLine,
  type AdminChatLineRef,
  type AdminMe,
  type AdminModsChange,
  type AdminOverview,
  type AdminRemoved,
  type AdminRestore,
  type AdminRoomChange,
  type AdminRoom,
  type AdminServerName,
  type AdminSettings,
  type AdminSettingsChange,
  type AdminStorage,
  type AdminStoredRoom,
  type AdminUser,
  UNATTENDED_HEADER,
} from "@mc/room-admin/api";
import {
  isRoomPicture,
  ROOM_PICTURE_BYTES,
  ROOM_PICTURE_TYPES,
  roomPictureAt,
  type RoomPicture,
} from "@mc/sync-worker/room-branding";
import { clientKey } from "@mc/sync-worker/client-key";
import {
  CHAT_BACKLOG_LINES,
  cleanRoomName,
  MAX_CHAT_LENGTH,
  MAX_ROOM_NAME_LENGTH,
  roomPasswordUsable,
} from "@mc/sync-worker/room-protocol";
import { type AddressTestInput, testAddress } from "../address-test.js";
import { type BackupProblem, BackupRefused, type Backups, isKeep } from "../backups/backups.js";
import { clientAddressOf } from "../client-address.js";
import { isWhoCanJoin } from "@mc/sync-worker/server-pass-protocol";
import { isModRule, isReach, ROOM_LIMITS, type ServerSettings, SettingRefused } from "../settings.js";

const ROOM_LIMIT_KEYS = Object.keys(ROOM_LIMITS) as (keyof typeof ROOM_LIMITS)[];
import { isRelease, type UpdateCheck } from "../updates.js";
import { SERVER_VERSION } from "../version.js";
import { deviceSuffixOf, type DeviceUser, knownDevice, makeDevice } from "./known-device.js";
import { createModStore, type ModStore } from "./mod-store.js";
import { PANEL, type PanelFiles, panelAnswer } from "./panel.js";
import { hashPassword, MAX_PASSWORD_LENGTH, passwordProblem, verifyPassword } from "./passwords.js";
import { oneTimePassword } from "../one-time-password.js";
import { SignInLimiter } from "../sign-in-limiter.js";
import { type AdminStore, isAdminRole, USER_NAME_PATTERN } from "./store.js";

/** A browser keeps one cookie of a name per host, whatever the port, so the name says which server it is for. */
const cookieNameOf = (serverId: string): string => `mc_room_admin_${serverId}`;
const DEVICE_KEPT_S = 365 * 24 * 60 * 60;
/**
 * How long one look at the rooms answers everybody. Looking takes a turn in every room, between its players' messages, so
 * it happens this often at most, however many panels are open.
 */
export const ROOMS_FRESH_MS = 2_000;
/** The same for the rooms' sizes, which are added up from every stored row. */
const SIZES_FRESH_MS = 10_000;
/** The answer to each thing a backup or a restore can be refused for. */
const BACKUP_REFUSED: Record<BackupProblem, number> = {
  "no-rooms": 409,
  "all-damaged": 409,
  "no-space": 507,
  failed: 500,
  busy: 409,
  "not-a-backup": 400,
  "newer-backup": 400,
  "other-server": 400,
  damaged: 400,
  "restore-over": 409,
  "rooms-changed": 409,
};
/** What stands for a room whose data is damaged: a restore has to name every room it erases. */
const UNREADABLE: Omit<AdminStoredRoom, "id" | "size"> = {
  createdAt: 0,
  locked: false,
  lastHostAt: 0,
  listed: false,
  state: "ended",
  seats: [],
  people: [],
  unreadable: true,
};
/** The longest a whole request may take to arrive: Node's own default, but for a backup sent over a slow connection. */
const REQUEST_MS = 5 * 60_000;
const UPLOAD_MS = 60 * 60_000;
/** An upload that sends nothing for this long is over. */
const UPLOAD_IDLE_MS = 60_000;
/** Room ids are 12 characters, so this names some thousands of rooms. */
const MAX_RESTORE_YES_BYTES = 256 * 1024;
const MAX_BODY_BYTES = 8 * 1024;
/** Each password check holds 19 MiB while it runs; past this many at once the answer is "try again". */
const MAX_HASHES_AT_ONCE = 4;

export interface AdminServerOptions {
  readonly store: AdminStore;
  /** The running room server, asked for its rooms and told its new settings. */
  readonly rooms: Pick<RoomServer, "health" | "admin" | "configure" | "probe" | "branding" | "storage">;
  readonly settings: ServerSettings;
  /** The backups of the rooms; without them (rooms kept in memory) their routes are not there. */
  readonly backups?: Backups;
  /** Addresses to suggest for players at home. */
  readonly homeAddresses?: () => readonly string[];
  readonly inContainer?: boolean;
  /** One of the downloads (`native-main.ts`): that is how it is updated. */
  readonly fromDownload?: boolean;
  /** The server can hear the games on its network (`home-finder.ts`). */
  readonly canBeFound?: boolean;
  /** Another program has the port the games ask on. */
  readonly findPortTaken?: () => boolean;
  /** Told whenever settings may have changed, for what the room server itself doesn't do; the answer waits for it. */
  readonly settingsChanged?: () => void | Promise<void>;
  /** Looks for a newer release, as the settings say, while this port is open. Without one, none is ever named. */
  readonly updates?: Pick<UpdateCheck, "newer" | "turn">;
  /** The version this server says it runs; its own unless a test says otherwise. */
  readonly version?: string;
  /** The built panel; a run from source has none, and answers only `/api`. */
  readonly panel?: PanelFiles;
  /** Take the address wrong passwords are counted by from `X-Forwarded-For`: only when a proxy is the one way in. */
  readonly trustProxy?: boolean;
  readonly now?: () => number;
  /** Tries an address for the Network page's test; tests pass their own, the network is the default. */
  readonly testAddress?: (input: AddressTestInput) => Promise<AdminAddressTest>;
  /** What is in the mod store; tests pass their own, the game's store is the default. */
  readonly modStore?: ModStore;
  readonly log?: (line: string) => void;
}

export interface AdminServer {
  readonly http: Server;
  listen(port: number, host?: string): Promise<number>;
  close(): Promise<void>;
}

/** An answer other than success, thrown from anywhere in a route. */
class Refused extends Error {
  constructor(
    readonly status: number,
    readonly reason: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(reason);
  }
}

interface Call {
  readonly req: IncomingMessage;
  readonly url: URL;
  readonly body: Record<string, unknown>;
  /** Reads the picture a PUT carries, once the route has checked who sent it. */
  readonly picture: (max: number) => Promise<Buffer>;
  readonly token: string | null;
}

interface Answer {
  readonly status?: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string | string[]>;
  /** Sent as it is, with the type in `headers`, instead of `body` as JSON. */
  readonly bytes?: Buffer;
  /** Sent from the disk, as `bytes` is. */
  readonly file?: string;
}

const text = (value: unknown, max: number): string => {
  if (typeof value !== "string" || value === "" || value.length > max) throw new Refused(400, "bad-request");
  return value;
};
/** A password is capped in characters; twice that covers every one of them being two UTF-16 units. */
const passwordIn = (value: unknown): string => text(value, MAX_PASSWORD_LENGTH * 2);
const nameIn = (value: unknown): string => text(value, 64).trim().toLowerCase();

const isModsChange = (value: unknown): value is AdminModsChange => {
  if (typeof value !== "object" || value === null) return false;
  const { add = [], remove = [] } = value as { readonly add?: unknown; readonly remove?: unknown };
  return [add, remove].every((ids) => Array.isArray(ids) && ids.every((id) => typeof id === "string"));
};

/** The change a request asks for. A setting it doesn't name stays as it is. */
const settingsIn = (body: Record<string, unknown>): AdminSettingsChange => {
  const { reach, join, setUp, liveList, roomsNeedPassword, modRule, chosenMods, proxy, findable, checkUpdates } = body;
  // A number that is not a whole number is a bad request; one outside the range is refused by the settings, by name.
  for (const key of ROOM_LIMIT_KEYS)
    if (body[key] !== undefined && !Number.isInteger(body[key])) throw new Refused(400, "bad-request");
  const typed = (["name", "address", "password", "welcome"] as const).filter((key) => body[key] !== undefined);
  if (typed.some((key) => typeof body[key] !== "string")) throw new Refused(400, "bad-request");
  if (reach !== undefined && !isReach(reach)) throw new Refused(400, "bad-request");
  if (join !== undefined && !isWhoCanJoin(join)) throw new Refused(400, "bad-request");
  if (modRule !== undefined && !isModRule(modRule)) throw new Refused(400, "bad-request");
  if (chosenMods !== undefined && !isModsChange(chosenMods)) throw new Refused(400, "bad-request");
  if (setUp !== undefined && setUp !== true) throw new Refused(400, "bad-request");
  for (const on of [liveList, roomsNeedPassword, proxy, findable, checkUpdates])
    if (on !== undefined && typeof on !== "boolean") throw new Refused(400, "bad-request");
  return {
    ...Object.fromEntries(typed.map((key) => [key, body[key]])),
    ...(reach ? { reach } : {}),
    ...(join ? { join } : {}),
    ...(setUp ? { setUp } : {}),
    ...(typeof liveList === "boolean" ? { liveList } : {}),
    ...(typeof roomsNeedPassword === "boolean" ? { roomsNeedPassword } : {}),
    ...(modRule ? { modRule } : {}),
    ...(chosenMods ? { chosenMods } : {}),
    ...(typeof proxy === "boolean" ? { proxy } : {}),
    ...(typeof findable === "boolean" ? { findable } : {}),
    ...(typeof checkUpdates === "boolean" ? { checkUpdates } : {}),
    ...Object.fromEntries(ROOM_LIMIT_KEYS.filter((key) => body[key] !== undefined).map((key) => [key, body[key]])),
  };
};

/** A `Set-Cookie` value; without `keptS` the browser drops it when it closes. */
const cookieFor = (name: string, req: IncomingMessage, value: string | null, keptS?: number): string => {
  // Plain http is normal here (http://localhost:8788), where a `Secure` cookie is not kept by every browser.
  const secure = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
  const age = value === null ? "; Max-Age=0" : keptS ? `; Max-Age=${keptS}` : "";
  return `${name}=${value ?? ""}; Path=/; HttpOnly; SameSite=Strict${secure}${age}`;
};

const tokenOf = (cookie: string, req: IncomingMessage): string | null => {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === cookie && value) return value;
  }
  return null;
};

/**
 * Refuses a change another web page could have sent with this browser's cookie. A plain form can send neither JSON nor an
 * image, and a page that sets either type needs a preflight this port never answers; the origin is checked as well.
 */
const refuseOtherSites = (req: IncomingMessage, sends: "json" | "image" | "file"): void => {
  const type = req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() ?? "";
  if (sends === "json" && type !== "application/json") throw new Refused(415, "json-only");
  if (sends === "image" && !ROOM_PICTURE_TYPES.some((allowed) => allowed === type))
    throw new Refused(415, "image-only");
  if (sends === "file" && type !== "application/octet-stream") throw new Refused(415, "file-only");
  const { origin, host } = req.headers;
  if (origin !== undefined && (!URL.canParse(origin) || new URL(origin).host !== host)) {
    throw new Refused(403, "other-site");
  }
};

const readBody = async (req: IncomingMessage, max: number): Promise<Record<string, unknown>> => {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > max) throw new Refused(413, "too-large", { Connection: "close" });
    parts.push(chunk);
  }
  if (size === 0) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.concat(parts).toString("utf8"));
  } catch {
    throw new Refused(400, "bad-request");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Refused(400, "bad-request");
  return parsed as Record<string, unknown>;
};

/** What a picture's request body says, read only up to `max` bytes: a longer one stops being read. */
const readPicture = async (req: IncomingMessage, max: number): Promise<Buffer> => {
  const tooLarge = new Refused(413, "too-large", { Connection: "close" });
  if (Number(req.headers["content-length"]) > max) throw tooLarge;
  const parts: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > max) throw tooLarge;
    parts.push(chunk);
  }
  return Buffer.concat(parts);
};

export function createAdminServer(options: AdminServerOptions): AdminServer {
  const { store, rooms, settings } = options;
  const panel = options.panel ?? PANEL;
  const now = options.now ?? Date.now;
  const log = options.log ?? ((line: string) => console.log(line));
  const modStore = options.modStore ?? createModStore();
  const startedAt = now();
  const { updates, version = SERVER_VERSION } = options;
  const cookieName = cookieNameOf(store.serverId);
  const sessionCookie = (req: IncomingMessage, token: string | null): Record<string, string> => ({
    "Set-Cookie": cookieFor(cookieName, req, token),
  });
  const deviceCookieNameOf = (name: string): string => `${cookieName}_device_${deviceSuffixOf(name)}`;
  const deviceOf = (req: IncomingMessage, user: DeviceUser): string | null =>
    knownDevice(store.deviceKey, user, tokenOf(deviceCookieNameOf(user.name), req));
  /** The cookies of someone who just proved their password: the session, and the device unless the browser has it. */
  const signedInCookies = (req: IncomingMessage, user: DeviceUser, token: string): Record<string, string[]> => {
    const cookies = [cookieFor(cookieName, req, token)];
    if (!deviceOf(req, user)) {
      const device = makeDevice(store.deviceKey, user);
      cookies.push(cookieFor(deviceCookieNameOf(user.name), req, device, DEVICE_KEPT_S));
    }
    return { "Set-Cookie": cookies };
  };
  const limiter = new SignInLimiter();
  /** What an unknown user's password is checked against, so the answer takes as long as for a real one. */
  const decoy = hashPassword(oneTimePassword());
  let hashing = 0;

  /** Runs one password hash, refusing when too many are already running. */
  const hashed = async <T>(work: () => Promise<T>): Promise<T> => {
    if (hashing >= MAX_HASHES_AT_ONCE) throw new Refused(503, "busy", { "Retry-After": "1" });
    hashing += 1;
    try {
      return await work();
    } finally {
      hashing -= 1;
    }
  };

  /** Checks a password someone typed. The try counts before the hash runs, so a burst cannot get past the limit. */
  const checkTyped = async (
    req: IncomingMessage,
    name: string,
    password: string,
    stored: string | null,
  ): Promise<boolean> => {
    const device = stored === null ? null : deviceOf(req, { name, stored });
    const whose = device ? `device ${device}` : clientKey(clientAddressOf(req, options.trustProxy));
    const wait = limiter.take(whose, now());
    if (wait > 0) throw new Refused(429, "too-many-tries", { "Retry-After": String(Math.ceil(wait / 1000)) });
    let wrong = false;
    try {
      const right = await hashed(async () => verifyPassword(password, stored ?? (await decoy)));
      wrong = !right || stored === null;
    } finally {
      if (!wrong) limiter.giveBack(whose);
    }
    return !wrong;
  };

  /**
   * Hashing takes a moment, so what was true before it is checked again, in one `store.atomically` with the write:
   * whoever asked may have lost their role, been turned off or been given another password meanwhile.
   */
  const unchanged = (name: string, stored: string | null): boolean =>
    store.user(name)?.disabled === false && store.passwordHash(name) === stored;
  /**
   * The same for a change made by someone signed in: their own session has to be live still, so one that was signed out,
   * ran out or ended with a password reset writes nothing.
   */
  const stillSignedIn = ({ token }: Call, actor: AdminUser): AdminUser => {
    const user = token ? store.session(token, now()) : null;
    if (!user || user.name !== actor.name || user.mustChange !== actor.mustChange) throw new Refused(401, "signed-out");
    return user;
  };
  /** Makes an owner's change, with what allowed it checked again in the same transaction. */
  const asOwner = <T>(call: Call, actor: AdminUser, change: () => T): T =>
    store.atomically(() => {
      if (stillSignedIn(call, actor).role !== "owner") throw new Refused(403, "owners-only");
      return change();
    });

  const brandingAction = (verb: "set" | "remove", picture: RoomPicture): AdminAction => `${verb}-${picture}`;

  /** Takes the body, which needs time to arrive, only from an owner, and keeps it if they still are one when it is here. */
  const setPicture = async (call: Call, actor: AdminUser, picture: RoomPicture): Promise<Answer> => {
    asOwner(call, actor, () => ({}));
    const bytes = await call.picture(ROOM_PICTURE_BYTES[picture]);
    return asOwner(call, actor, () => {
      const problem = rooms.branding.set(picture, bytes);
      if (problem) throw new Refused(problem === "too-large" ? 413 : 400, problem);
      store.log(actor.name, brandingAction("set", picture), now());
      return { body: { branding: rooms.branding.ids } };
    });
  };

  const removePicture = (actor: AdminUser, picture: RoomPicture): Answer => {
    rooms.branding.remove(picture);
    store.log(actor.name, brandingAction("remove", picture), now());
    return { body: { branding: rooms.branding.ids } };
  };

  /** A picture by its address, for anyone: the game shows it before a visitor can sign in. */
  const pictureAt = (path: string): Answer => {
    const wanted = roomPictureAt(path.slice("/api".length));
    const picture = wanted && rooms.branding.get(wanted.picture, wanted.id);
    if (!picture) throw new Refused(404, "not-found");
    const headers = { "Content-Type": picture.type, "Cache-Control": "public, max-age=31536000, immutable" };
    return { bytes: picture.bytes, headers };
  };

  const me = (user: AdminUser): AdminMe => ({ ...user, toSetUp: user.role === "owner" && !settings.setUp });

  const signIn = async ({ req, body, token }: Call): Promise<Answer> => {
    const name = nameIn(body.name);
    const stored = store.passwordHash(name);
    const right = await checkTyped(req, name, passwordIn(body.password), stored);
    return store.atomically(() => {
      if (!right || !unchanged(name, stored)) throw new Refused(401, "wrong-password");
      if (token) store.endSession(token);
      const started = store.startSession(name, now());
      store.noteSignIn(name, now());
      return {
        body: { user: me(store.user(name)!) },
        headers: signedInCookies(req, { name, stored: stored! }, started),
      };
    });
  };

  const changePassword = async (call: Call, user: AdminUser): Promise<Answer> => {
    const { req, body } = call;
    const next = passwordIn(body.next);
    const problem = passwordProblem(next);
    if (problem) throw new Refused(400, problem);
    const stored = store.passwordHash(user.name) ?? "";
    if (!user.mustChange && !(await checkTyped(req, user.name, passwordIn(body.current), stored))) {
      throw new Refused(403, "wrong-password");
    }
    if (await hashed(() => verifyPassword(next, stored))) throw new Refused(400, "same-password");
    const hash = await hashed(() => hashPassword(next));
    return store.atomically(() => {
      stillSignedIn(call, user);
      if (!unchanged(user.name, stored)) throw new Refused(401, "signed-out");
      store.setPassword(user.name, hash, false);
      store.log(user.name, "change-password", now());
      // Every session ended with the old password; this one carries on under a new token.
      const token = store.startSession(user.name, now());
      return {
        body: { user: me(store.user(user.name)!) },
        headers: signedInCookies(req, { name: user.name, stored: hash }, token),
      };
    });
  };

  /** The last look at the rooms; `doneAt` is missing while it is still under way, and whoever asks then waits for it. */
  let look: { readonly rooms: Promise<AdminRoom[]>; doneAt?: number } | null = null;
  const currentRooms = (): Promise<AdminRoom[]> => {
    if (look && (look.doneAt === undefined || now() - look.doneAt < ROOMS_FRESH_MS)) return look.rooms;
    const mine: NonNullable<typeof look> = { rooms: rooms.admin.rooms() };
    look = mine;
    mine.rooms.then(
      () => void (mine.doneAt = now()),
      // One that failed is no answer for whoever asks next.
      () => void (look = null),
    );
    return mine.rooms;
  };

  /** The rooms for a question by `call`, whose session may have ended while a busy room kept it waiting. */
  const roomsFor = async ({ token }: Call): Promise<AdminRoom[]> => {
    const all = await currentRooms();
    const user = token ? store.session(token, now(), false) : null;
    if (!user || user.mustChange) throw new Refused(401, "signed-out");
    return all;
  };

  /** The same for an answer about one room that is gone by now, or never was (null). */
  const found = <T>(answer: T | null | false): T => {
    if (answer === null || answer === false) throw new Refused(404, "not-found");
    return answer;
  };

  /** The chat lines taken out, by room, without their words: whoever looks next sees that one was, and by whom. */
  const removedLines = new Map<string, AdminChatLine[]>();

  /** Does something in a room and logs it under the room's code. The next question about the rooms then looks again. */
  const inRoom = async <T>(
    call: Call,
    actor: AdminUser,
    id: string,
    act: () => Promise<T>,
    log: (done: T) => readonly (readonly [action: AdminAction, name?: string | undefined])[],
  ): Promise<T> => {
    // Asked first: a room that closes takes its code with it.
    const code = (await currentRooms()).find((room) => room.id === id)?.code ?? id;
    stillSignedIn(call, actor);
    try {
      const done = await act();
      for (const [action, name] of log(done)) {
        store.log(actor.name, action, now(), name === undefined ? code : `${name} (${code})`);
      }
      return done;
    } finally {
      look = null;
    }
  };

  const removePerson = async (call: Call, actor: AdminUser, id: string): Promise<Answer> => {
    const { body } = call;
    const person = text(body.person, 64);
    const { block } = body;
    if (block !== null && block !== "room" && block !== "server") throw new Refused(400, "bad-request");
    const { closed } = await inRoom(
      call,
      actor,
      id,
      async () => {
        const removed = await rooms.admin.removePerson(id, person, block && { scope: block, by: actor.name });
        if (removed === "no-address") throw new Refused(409, "no-address");
        return found(removed);
      },
      ({ name = "?", closed: ended }) => [
        ["remove-person", name],
        ...(block === "server" ? ([["block-from-server", name]] as const) : []),
        ...(block === "room" && !ended ? ([["block-from-room", name]] as const) : []),
        ...(ended ? ([["close-room"]] as const) : []),
      ],
    );
    return { body: { closed } satisfies AdminRemoved };
  };

  const closeRoom = async (call: Call, actor: AdminUser, id: string): Promise<Answer> => {
    await inRoom(
      call,
      actor,
      id,
      async () => found(await rooms.admin.closeRoom(id)),
      () => [["close-room"]],
    );
    removedLines.delete(id);
    return { status: 204 };
  };

  const changeRoom = async (call: Call, actor: AdminUser, id: string): Promise<Answer> => {
    // Checked field by field below, as a body is whatever the browser sent.
    const { name, password } = call.body as AdminRoomChange;
    if (name === undefined && password === undefined) throw new Refused(400, "bad-request");
    if (name !== undefined && name !== null && (typeof name !== "string" || name.length > MAX_ROOM_NAME_LENGTH * 4)) {
      throw new Refused(400, "bad-request");
    }
    // The protocol's own rule, the one the room applies: nothing but spaces, a lone surrogate or past 64 characters is refused.
    if (password !== undefined && password !== null && !roomPasswordUsable(password)) {
      throw new Refused(400, "bad-request");
    }
    // A name with nothing visible in it takes the name away, as the room itself would keep it.
    const newName = name === undefined ? undefined : cleanRoomName(name);
    // A fresh look: a room made since the last one is not in it yet.
    look = null;
    const room = (await currentRooms()).find((one) => one.id === id);
    if (!room) throw new Refused(404, "not-found");
    if (room.code === undefined) throw new Refused(409, "no-code");
    const done: AdminAction[] = [];
    await inRoom(
      call,
      actor,
      id,
      async () => {
        if (newName !== undefined) {
          found(await rooms.admin.rename(id, newName));
          done.push("rename-room");
        }
        if (password !== undefined) {
          found(await rooms.admin.setPassword(id, password as string | null));
          done.push(password === null ? "remove-room-password" : "set-room-password");
        }
        return null;
      },
      () => done.map((action) => [action, action === "rename-room" && newName ? newName : undefined] as const),
    );
    return { status: 204 };
  };

  const chat = async ({ token }: Call, id: string): Promise<Answer> => {
    const said = found(await rooms.admin.chat(id));
    if (!token || !store.session(token, now(), false)) throw new Refused(401, "signed-out");
    const lines: AdminChatLine[] = said.map(({ from, name, text: words, at }) => ({
      from,
      ...(name === undefined ? {} : { name }),
      text: words,
      at,
    }));
    return { body: { lines: [...lines, ...(removedLines.get(id) ?? [])].sort((a, b) => a.at - b.at) } };
  };

  const removeChatLine = async (call: Call, actor: AdminUser, id: string): Promise<Answer> => {
    const { body } = call;
    const { at } = body;
    if (typeof at !== "number") throw new Refused(400, "bad-request");
    const line: AdminChatLineRef = { from: text(body.from, 64), at, text: text(body.text, MAX_CHAT_LENGTH * 2) };
    const { from, name } = await inRoom(
      call,
      actor,
      id,
      async () => found(await rooms.admin.removeChatLine(id, line)),
      (removed) => [["remove-chat-line", removed.name ?? "?"]],
    );
    const gone: AdminChatLine = { from, ...(name === undefined ? {} : { name }), text: "", at, removedBy: actor.name };
    removedLines.set(id, [...(removedLines.get(id) ?? []), gone].slice(-CHAT_BACKLOG_LINES));
    // A room that is gone can't be asked about again, so its lines go as the next one is taken out.
    const open = new Set((await currentRooms()).map((room) => room.id));
    for (const room of removedLines.keys()) if (!open.has(room)) removedLines.delete(room);
    return { status: 204 };
  };

  const unblock = (actor: AdminUser, id: string): Answer => {
    const block = found(rooms.admin.unblock(Number(id)));
    const where = block.room ? ` (${block.room.code ?? block.room.id})` : "";
    store.log(actor.name, "unblock", now(), `${block.name ?? block.address}${where}`);
    return { status: 204 };
  };

  const overview = async (call: Call, { role }: AdminUser): Promise<AdminOverview> => {
    const { name, sockets } = rooms.health();
    const all = await roomsFor(call);
    const people = all.reduce((sum, room) => sum + room.people.length, 0);
    const newer = role === "owner" ? updates?.newer : null;
    return {
      name,
      version,
      startedAt,
      rooms: all.length,
      people,
      sockets,
      ...(newer
        ? {
            newer: { ...newer, inContainer: options.inContainer ?? false, fromDownload: options.fromDownload ?? false },
          }
        : {}),
    };
  };

  const settingsView = (): AdminSettings => ({
    ...settings.view(),
    homeAddresses: options.homeAddresses?.() ?? [],
    inContainer: options.inContainer ?? false,
    canBeFound: options.canBeFound ?? false,
    findPortTaken: options.findPortTaken?.() ?? false,
    version,
    isRelease: isRelease(version),
  });

  const changeSettings = ({ body }: Call, actor: AdminUser): void => {
    const done = (action: AdminAction, target?: string) => store.log(actor.name, action, now(), target);
    try {
      const changed = settings.change(settingsIn(body));
      if (changed.includes("name")) done("rename-server", settings.name);
      if (changed.includes("reach") || changed.includes("address")) done("change-network");
      if (changed.includes("password")) done("change-join-password");
      if (changed.includes("join")) done("change-who-can-join");
      if (changed.includes("liveList")) done("change-live-list", settings.liveList ? "on" : "off");
      // It follows who connects, too: only a change of its own is worth a line.
      if (changed.includes("findable") && !changed.includes("reach")) {
        done("change-findable", settings.findable ? "on" : "off");
      }
      if (changed.includes("roomsNeedPassword")) {
        done("change-room-rules", settings.roomsNeedPassword ? "on" : "off");
      }
      const limits = ROOM_LIMIT_KEYS.filter((key) => changed.includes(key));
      // The log's target says what is now so: "maxRoomParticipants=30 roomsPerIpPerDay=50".
      if (limits.length > 0) {
        done("change-room-rules", limits.map((key) => `${key}=${settings.limit(key)}`).join(" "));
      }
      if (changed.includes("welcome")) done(settings.welcome ? "change-welcome" : "remove-welcome");
      if (changed.includes("modRule") || changed.includes("chosenMods")) {
        done("change-room-mods", settings.view().modRule);
      }
      if (changed.includes("proxy")) done("change-proxy", settings.proxy ? "on" : "off");
      if (changed.includes("checkUpdates")) done("change-update-check", settings.checkUpdates ? "on" : "off");
    } catch (error) {
      throw error instanceof SettingRefused ? new Refused(400, error.reason) : error;
    } finally {
      // What was kept is what runs, whatever went wrong after it was.
      rooms.configure({
        name: settings.name,
        access: settings.access,
        join: settings.join,
        liveList: settings.liveList,
        roomsNeedPassword: settings.roomsNeedPassword,
        welcome: settings.welcome,
        allowedMods: settings.roomMods,
        maxRoomParticipants: settings.limit("maxRoomParticipants"),
        roomsPerIpPerDay: settings.limit("roomsPerIpPerDay"),
        roomLookupsPerIpPerHour: settings.limit("roomLookupsPerIpPerHour"),
        trustProxy: settings.proxy,
      });
      updates?.turn(settings.checkUpdates);
    }
  };

  const saveSettings = async (call: Call, actor: AdminUser): Promise<Answer> => {
    try {
      asOwner(call, actor, () => changeSettings(call, actor));
    } finally {
      // Outside the transaction, which can't wait.
      await options.settingsChanged?.();
    }
    return { body: settingsView() };
  };

  let testing = false;
  /** Tries the saved address from here (`address-test.ts`), one test at a time, and answers only what the panel shows. */
  const testNetwork = async (call: Call, actor: AdminUser): Promise<Answer> => {
    const { address, reach, proxy, port } = settings.view();
    if (address === "") throw new Refused(409, "no-address");
    if (testing) throw new Refused(409, "test-running");
    asOwner(call, actor, () => ({}));
    testing = true;
    try {
      const result = await (options.testAddress ?? testAddress)({ address, reach, proxy, port, probe: rooms.probe });
      // The test takes a while: whoever asked may have signed out or lost their role meanwhile, and is told nothing then.
      asOwner(call, actor, () => ({}));
      return { body: result satisfies AdminAddressTest };
    } finally {
      testing = false;
    }
  };

  const addUser = async (call: Call, actor: AdminUser): Promise<Answer> => {
    const { body } = call;
    const name = nameIn(body.name);
    const { role } = body;
    if (!USER_NAME_PATTERN.test(name)) throw new Refused(400, "bad-name");
    if (!isAdminRole(role)) throw new Refused(400, "bad-role");
    if (store.user(name)) throw new Refused(409, "name-taken");
    const password = oneTimePassword();
    const hash = await hashed(() => hashPassword(password));
    return asOwner(call, actor, () => {
      if (!store.addUser(name, role, hash, now())) throw new Refused(409, "name-taken");
      store.log(actor.name, "add-user", now(), name);
      return { status: 201, body: { user: store.user(name), password } };
    });
  };

  const patchUser = ({ body }: Call, actor: AdminUser, user: AdminUser): Answer => {
    const { role, disabled } = body;
    if (role !== undefined && !isAdminRole(role)) throw new Refused(400, "bad-role");
    if (disabled !== undefined && typeof disabled !== "boolean") throw new Refused(400, "bad-request");
    const newRole = role !== undefined && role !== user.role;
    const turned = disabled !== undefined && disabled !== user.disabled;
    const change = { ...(newRole ? { role } : {}), ...(turned ? { disabled } : {}) };
    if (!store.updateUser(user.name, change)) throw new Refused(409, "last-owner");
    if (newRole) store.log(actor.name, "change-role", now(), user.name);
    if (turned) store.log(actor.name, disabled ? "turn-off-user" : "turn-on-user", now(), user.name);
    return { body: { user: store.user(user.name) } };
  };

  const removeUser = (actor: AdminUser, user: AdminUser): Answer => {
    if (!store.removeUser(user.name)) throw new Refused(409, "last-owner");
    store.log(actor.name, "remove-user", now(), user.name);
    return { status: 204 };
  };

  const resetPassword = async (call: Call, actor: AdminUser, user: AdminUser): Promise<Answer> => {
    // Your own goes through `POST /api/password`, which asks for the current one.
    if (user.name === actor.name) throw new Refused(409, "own-password");
    const password = oneTimePassword();
    const stored = store.passwordHash(user.name);
    const hash = await hashed(() => hashPassword(password));
    return asOwner(call, actor, () => {
      if (!store.user(user.name)) throw new Refused(404, "not-found");
      // Removed and added again meanwhile, it is somebody else's account. Every stored hash has its own salt.
      if (store.passwordHash(user.name) !== stored) throw new Refused(409, "user-changed");
      store.setPassword(user.name, hash, true);
      store.log(actor.name, "reset-password", now(), user.name);
      return { body: { user: store.user(user.name), password } };
    });
  };

  /** Runs a piece of a backup's or a restore's work, with its refusals as answers. */
  const withBackups = async <T>(work: (backups: Backups) => T | Promise<T>): Promise<T> => {
    if (!options.backups) throw new Refused(404, "not-found");
    try {
      return await work(options.backups);
    } catch (error) {
      throw error instanceof BackupRefused ? new Refused(BACKUP_REFUSED[error.reason], error.reason) : error;
    }
  };

  let sizes: { readonly at: number; readonly by: ReadonlyMap<string, number> } | null = null;
  /** Said once: the page asks every few seconds. */
  let folderSaid = "";
  /** Null when the folder can't be read, so that the rooms are still listed. */
  const backupsView = (): AdminStorage["backups"] => {
    try {
      const view = options.backups?.view() ?? null;
      folderSaid = "";
      return view;
    } catch (error) {
      if (folderSaid !== String(error)) log(`the backups folder can't be read: ${String(error)}`);
      folderSaid = String(error);
      return null;
    }
  };

  const storageView = async (call: Call): Promise<AdminStorage> => {
    let stored = await roomsFor(call);
    const seen = (id: string): boolean => stored.some((room) => room.id === id);
    let missing = rooms.storage.ids().filter((id) => !seen(id));
    if (missing.length > 0) {
      // Opened since that look, or its data is damaged: a look that began after it was there tells them apart.
      look = null;
      stored = await roomsFor(call);
      const now = new Set(rooms.storage.ids());
      missing = missing.filter((id) => !seen(id) && now.has(id));
    }
    if (!sizes || now() - sizes.at >= SIZES_FRESH_MS || stored.some(({ id }) => !sizes?.by.has(id))) {
      sizes = { at: now(), by: rooms.storage.sizes() };
    }
    const { by } = sizes;
    return {
      rooms: [
        ...stored.map((room) => ({ ...room, size: by.get(room.id) ?? 0 })),
        ...missing.map((id) => ({ ...UNREADABLE, id, size: by.get(id) ?? 0 })),
      ],
      backups: backupsView(),
    };
  };

  const backUp = async (call: Call, actor: AdminUser): Promise<Answer> => {
    asOwner(call, actor, () => ({}));
    const made = await withBackups((backups) => backups.create());
    store.log(actor.name, "back-up", now());
    return { status: 201, body: made };
  };

  const changeBackups = (call: Call, actor: AdminUser): Promise<Answer> => {
    const { daily, keep } = call.body;
    if (daily !== undefined && typeof daily !== "boolean") throw new Refused(400, "bad-request");
    if (keep !== undefined && !isKeep(keep)) throw new Refused(400, "keep-range");
    const change: AdminBackupsChange = { ...(daily === undefined ? {} : { daily }), ...(keep ? { keep } : {}) };
    return withBackups((backups) =>
      asOwner(call, actor, () => {
        // The log's target says what is now so: "daily=on keep=7".
        if (backups.change(change)) {
          const view = backups.view();
          store.log(actor.name, "change-backups", now(), `daily=${view.daily ? "on" : "off"} keep=${view.keep}`);
        }
        return { body: backups.view() };
      }),
    );
  };

  const download = async (actor: AdminUser, id: string): Promise<Answer> => {
    const kept = found(await withBackups((backups) => backups.file(id)));
    store.log(actor.name, "download-backup", now(), id);
    const headers = {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(kept.size),
      "Content-Disposition": `attachment; filename="${kept.name}"`,
    };
    return { file: kept.path, headers };
  };

  /** Takes the file only from an owner, as `setPicture` does. */
  const uploadBackup = async (call: Call, actor: AdminUser): Promise<Answer> => {
    asOwner(call, actor, () => ({}));
    return withBackups(async (backups) => {
      const { req } = call;
      req.setTimeout(UPLOAD_IDLE_MS, () => req.destroy());
      // From then on the wait is for the server, which is reading the file.
      req.once("end", () => req.setTimeout(0));
      const staged = await backups.stage(req.iterator({ destroyOnReturn: false })).catch(async (error: unknown) => {
        // An answer while the file is still on its way would be lost with the connection: a full disk has to be said.
        if (error instanceof BackupRefused) for await (const _ of req);
        throw error;
      });
      try {
        return asOwner(call, actor, () => ({ body: staged satisfies AdminRestore }));
      } catch (error) {
        backups.forget(staged.id);
        throw error;
      }
    });
  };

  const restore = (call: Call, actor: AdminUser, id: string): Promise<Answer> => {
    const shown = call.body.rooms;
    if (!Array.isArray(shown) || shown.some((room) => typeof room !== "string")) throw new Refused(400, "bad-request");
    return withBackups((backups) => {
      asOwner(call, actor, () => ({}));
      const madeAt = backups.restore(id, shown as string[]);
      // Every look at the rooms from before is of rooms that are gone.
      look = null;
      sizes = null;
      removedLines.clear();
      try {
        store.log(actor.name, "restore-backup", now(), String(madeAt));
      } catch (error) {
        // The rooms are replaced: an answer that says otherwise would be worse than a gap in the log.
        log(`the restore by ${actor.name} is not in the admin log: ${String(error)}`);
      }
      return { status: 204 };
    });
  };

  const route = async (call: Call): Promise<Answer> => {
    const { req, url, token } = call;
    const at = `${req.method} ${url.pathname}`;
    if (at === "GET /api/server") {
      const { name, branding } = rooms.health();
      return { body: { name, branding } satisfies AdminServerName };
    }
    if (req.method === "GET" && url.pathname.startsWith("/api/branding/")) return pictureAt(url.pathname);
    if (at === "POST /api/sign-in") return signIn(call);
    const user = token ? store.session(token, now(), req.headers[UNATTENDED_HEADER] === undefined) : null;
    if (!user) throw new Refused(401, "signed-out");
    if (at === "POST /api/sign-out") {
      store.endSession(token!);
      return { status: 204, headers: sessionCookie(req, null) };
    }
    if (at === "GET /api/me") return { body: { user: me(user) } };
    if (at === "POST /api/password") return changePassword(call, user);
    if (user.mustChange) throw new Refused(403, "change-password");
    if (at === "GET /api/overview") return { body: await overview(call, user) };
    if (at === "GET /api/rooms") return { body: { rooms: await roomsFor(call) } };

    const room = /^\/api\/rooms\/([A-Za-z0-9_-]+)(\/people\/remove|\/chat|\/chat\/remove)?$/.exec(url.pathname);
    if (room) {
      const [, id = "", what = ""] = room;
      if (what === "" && req.method === "DELETE") return closeRoom(call, user, id);
      if (what === "" && req.method === "PATCH") return changeRoom(call, user, id);
      if (what === "/people/remove" && req.method === "POST") return removePerson(call, user, id);
      if (what === "/chat" && req.method === "GET") return chat(call, id);
      if (what === "/chat/remove" && req.method === "POST") return removeChatLine(call, user, id);
      throw new Refused(405, "method-not-allowed");
    }
    if (at === "GET /api/blocks") return { body: { blocks: rooms.admin.blocks() } };
    const block = /^\/api\/blocks\/(\d+)$/.exec(url.pathname)?.[1];
    if (block && req.method === "DELETE") return unblock(user, block);

    const picture = /^\/api\/branding\/([^/]+)$/.exec(url.pathname)?.[1];
    if (picture !== undefined) {
      if (!isRoomPicture(picture)) throw new Refused(404, "not-found");
      if (user.role !== "owner") throw new Refused(403, "owners-only");
      if (req.method === "PUT") return setPicture(call, user, picture);
      if (req.method === "DELETE") return asOwner(call, user, () => removePicture(user, picture));
      throw new Refused(405, "method-not-allowed");
    }

    const one = /^\/api\/users\/([^/]+)(\/password)?$/.exec(url.pathname);
    const owners = [
      "/api/users",
      "/api/log",
      "/api/settings",
      "/api/network/test",
      "/api/storage",
      "/api/backups",
      "/api/restore",
      "/api/mods",
    ];
    const backup = /^\/api\/backups\/([^/]+)$/.exec(url.pathname)?.[1];
    const restoring = /^\/api\/restore\/([^/]+)$/.exec(url.pathname)?.[1];
    if (!one && backup === undefined && restoring === undefined && !owners.includes(url.pathname))
      throw new Refused(404, "not-found");
    if (user.role !== "owner") throw new Refused(403, "owners-only");
    if (at === "GET /api/users") return { body: { users: store.users() } };
    if (at === "POST /api/users") return addUser(call, user);
    if (at === "GET /api/settings") return { body: settingsView() };
    if (at === "PATCH /api/settings") return saveSettings(call, user);
    if (at === "POST /api/network/test") return testNetwork(call, user);
    if (at === "GET /api/storage") return { body: await storageView(call) };
    if (at === "POST /api/backups") return backUp(call, user);
    if (at === "PATCH /api/backups") return changeBackups(call, user);
    if (backup !== undefined && req.method === "GET") return download(user, backup);
    if (at === "PUT /api/restore") return uploadBackup(call, user);
    if (restoring !== undefined && req.method === "POST") return restore(call, user, restoring);
    if (restoring !== undefined && req.method === "DELETE") {
      await withBackups((backups) => backups.forget(restoring));
      return { status: 204 };
    }
    if (at === "GET /api/mods") {
      const mods = await modStore.list();
      if (!mods) throw new Refused(502, "no-store");
      return { body: { mods } };
    }
    if (at === "GET /api/log") {
      const before = Number(url.searchParams.get("before"));
      const entries = store.logPage(now(), Number.isSafeInteger(before) && before > 0 ? before : undefined);
      return { body: { entries } };
    }
    if (one) {
      // A user name needs no escaping, so a path that holds an escape names nobody.
      const target = store.user(one[1]!);
      if (!target) throw new Refused(404, "not-found");
      if (one[2] && req.method === "POST") return resetPassword(call, user, target);
      if (!one[2] && req.method === "PATCH") return asOwner(call, user, () => patchUser(call, user, target));
      if (!one[2] && req.method === "DELETE") return asOwner(call, user, () => removeUser(user, target));
    }
    throw new Refused(405, "method-not-allowed");
  };

  const answer = async (req: IncomingMessage): Promise<Answer> => {
    try {
      const base = "http://room-admin";
      if (!URL.canParse(req.url ?? "/", base)) throw new Refused(400, "bad-request");
      const url = new URL(req.url ?? "/", base);
      const reads = req.method === "GET";
      const sendsPicture = req.method === "PUT" && url.pathname.startsWith("/api/branding/");
      const sendsBackup = req.method === "PUT" && url.pathname === "/api/restore";
      if (!reads) refuseOtherSites(req, sendsPicture ? "image" : sendsBackup ? "file" : "json");
      const max = url.pathname.startsWith("/api/restore/") ? MAX_RESTORE_YES_BYTES : MAX_BODY_BYTES;
      const body = reads || sendsPicture || sendsBackup ? {} : await readBody(req, max);
      return await route({
        req,
        url,
        body,
        picture: (most) => readPicture(req, most),
        token: tokenOf(cookieName, req),
      });
    } catch (error) {
      if (error instanceof Refused) {
        // A picture or a backup that is refused may still be on its way: the connection is closed on it, not read to the end.
        const headers = req.method === "PUT" ? { Connection: "close", ...error.headers } : error.headers;
        return { status: error.status, body: { reason: error.reason }, headers };
      }
      // Whoever asked hung up part way through: nothing went wrong here, and there is nobody to answer.
      if (!(req.destroyed && !req.complete)) log(`error in admin request: ${String(error)}`);
      return { status: 500, body: { reason: "server" } };
    }
  };

  const http = createServer({ requestTimeout: UPLOAD_MS }, (req, res) => {
    if (req.method !== "PUT" || req.url !== "/api/restore") {
      const late = setTimeout(() => void (req.complete || req.destroy()), REQUEST_MS);
      late.unref();
      req.once("close", () => clearTimeout(late));
    }
    const file = panelAnswer(panel, req);
    if (file) {
      res.writeHead(file.status, file.headers);
      res.end(file.body);
      return;
    }
    void answer(req).then(({ status = 200, body, bytes, file: path, headers }) => {
      if (res.destroyed) return;
      res.writeHead(status, {
        "Cache-Control": "no-store",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        ...(body === undefined ? {} : { "Content-Type": "application/json; charset=utf-8" }),
        ...headers,
      });
      // A download that breaks off is the browser's to try again; a file that can't be read ends the connection short.
      if (path !== undefined) return pipeline(createReadStream(path), res, () => {});
      res.end(bytes ?? (body === undefined ? undefined : JSON.stringify(body)));
    });
  });

  return {
    http,
    listen: (port, host = "127.0.0.1") =>
      new Promise((resolve, reject) => {
        http.once("error", reject);
        http.listen(port, host, () => {
          http.off("error", reject);
          updates?.turn(settings.checkUpdates);
          const address = http.address();
          resolve(typeof address === "object" && address ? address.port : port);
        });
      }),
    close: async () => {
      updates?.turn(false);
      const closed = new Promise<void>((resolve) => http.close(() => resolve()));
      http.closeAllConnections();
      await closed;
    },
  };
}
