/**
 * Backups of the rooms (GitHub issue #1454): files in DATA_DIR/backups, made when an owner asks or once a day, and put
 * back from a file an owner picks. A backup holds the open rooms with their games and chat (`room-snapshot.ts`). The
 * admins, their passwords, the server's settings, its blocks and players' network addresses are not in it.
 *
 * DATA_DIR/backups.json keeps the choices and the key every backup is signed with (`backup-file.ts`). Without that key
 * a backup can't be restored, so a server moves to another machine with its whole data folder.
 */
import { randomBytes } from "node:crypto";
import {
  copyFileSync,
  createWriteStream,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  statfsSync,
  statSync,
} from "node:fs";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import {
  type AdminBackup,
  type AdminBackups,
  type AdminBackupsChange,
  type AdminBackupProblem,
} from "@mc/room-admin/api";
import { readKept, writeKept } from "../kept-file.js";
import { StagedRooms } from "../room-snapshot.js";
import type { RoomServer } from "../server.js";
import { SERVER_VERSION } from "../version.js";
import { BackupUnreadable, type BadBackup, closed, type DiskGuard, readBackup, writeBackup } from "./backup-file.js";

/** The hour of the daily backup, by the server's own clock. */
export const DAILY_HOUR = 9;
export const KEEP = { default: 7, min: 1, max: 30 } as const;
/** How long an uploaded backup waits for the owner's yes. */
export const STAGED_MS = 15 * 60_000;
/** A daily backup that failed is tried again after this long. */
export const RETRY_MS = 60 * 60_000;
const TICK_MS = 60_000;
/** Nothing here may leave the rooms on the same disk less than this. It is looked at first, and once every so much. */
export const DISK_LEFT_BYTES = 64 * 1024 * 1024;
const DISK_LOOK_BYTES = 16 * 1024 * 1024;

const FILE = ".mcrooms";
/** A backup's id is when it was made, in UTC: 20261222T140000000Z. */
const ID = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)(\d{3})Z$/;
const idOf = (at: number): string => new Date(at).toISOString().replace(/[-:.]/g, "");
const timeOf = (id: string): number => Date.parse(id.replace(ID, "$1-$2-$3T$4:$5:$6.$7Z"));
/** Files being written, or waiting for a yes: of no use to the next start. */
const PART = "part-";

export type BackupProblem =
  | AdminBackupProblem
  | BadBackup
  /** One is being made or read already. */
  | "busy"
  /** The uploaded backup is gone: too long ago, or another took its place. */
  | "restore-over"
  /** A room is open that the owner was not told would be erased. */
  | "rooms-changed";

export class BackupRefused extends Error {
  constructor(readonly reason: BackupProblem) {
    super(reason);
  }
}

interface Kept {
  readonly key: string;
  readonly daily: boolean;
  readonly keep: number;
  /** When the daily backup was turned on: the slots before it are not missed ones. */
  readonly since: number;
}

interface Staged {
  readonly id: string;
  readonly file: string;
  readonly at: number;
  readonly rooms: number;
  readonly timer: ReturnType<typeof setTimeout>;
}

export interface BackupsOptions {
  readonly dataDir: string;
  /** The server's own id: a backup names it. */
  readonly serverId: string;
  readonly storage: RoomServer["storage"];
  readonly now?: () => number;
  /** The bytes free on the disk of a folder. */
  readonly free?: (dir: string) => number;
  readonly log?: (line: string) => void;
}

export const isKeep = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= KEEP.min && (value as number) <= KEEP.max;

const isKey = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);

const isKept = (value: unknown): value is Kept => {
  const { key, daily, keep, since } = (value ?? {}) as Partial<Kept>;
  return isKey(key) && typeof daily === "boolean" && isKeep(keep) && typeof since === "number";
};

/** The last time the clock showed `DAILY_HOUR`, or the next one with `days` 1. */
const slot = (now: number, days: 0 | 1): number => {
  const at = new Date(now);
  at.setHours(DAILY_HOUR, 0, 0, 0);
  if (at.getTime() > now) at.setDate(at.getDate() - 1);
  // Set again, as the clock may have been put forward or back in between.
  at.setDate(at.getDate() + days);
  at.setHours(DAILY_HOUR, 0, 0, 0);
  return at.getTime();
};

/** A full disk, from the file system or from SQLite. */
const isFull = (error: unknown): boolean => {
  const { code, errcode } = error as { code?: unknown; errcode?: unknown };
  return code === "ENOSPC" || code === "EDQUOT" || errcode === 13;
};

const freeOn = (dir: string): number => {
  const { bavail, bsize } = statfsSync(dir);
  return bavail * bsize;
};

export class Backups {
  readonly #dir: string;
  readonly #settings: string;
  readonly #options: BackupsOptions;
  readonly #now: () => number;
  readonly #log: (line: string) => void;
  readonly #stop = new AbortController();
  #kept: Kept;
  /** The backup being made, or the file being read. One at a time: each can be the size of every room there is. */
  #work: Promise<unknown> | null = null;
  #staged: Staged | null = null;
  /** The daily backup's slot that needs nothing more, as there was nothing to back up. */
  #done = 0;
  #failed: { readonly at: number; readonly reason: AdminBackupProblem } | null = null;
  #leftOut: readonly string[] = [];
  /** The restore that was done last: its answer may have been lost, and the yes is then said again. */
  #restored: { readonly id: string; readonly at: number } | null = null;
  #timer: ReturnType<typeof setInterval> | null = null;

  constructor(options: BackupsOptions) {
    this.#options = options;
    this.#now = options.now ?? Date.now;
    this.#log = options.log ?? ((line) => console.log(line));
    this.#dir = join(options.dataDir, "backups");
    this.#settings = join(options.dataDir, "backups.json");
    this.#ensureDir();
    for (const name of readdirSync(this.#dir)) if (name.startsWith(PART)) this.#remove(join(this.#dir, name));
    const kept = readKept(this.#settings);
    if (isKept(kept)) this.#kept = kept;
    else {
      // Whatever can be used stays, above all the key: without it no backup made before can be restored.
      const { key, daily, keep, since } = (kept ?? {}) as Partial<Kept>;
      if (kept !== undefined) {
        const aside = `${this.#settings}.damaged-${idOf(this.#now())}`;
        // A copy: when the new one can't be written, the key is still where the next start looks for it.
        copyFileSync(this.#settings, aside);
        this.#log(
          isKey(key)
            ? `backups.json had settings that can't be used, which start over. What it held is in ${aside}.`
            : `backups.json is damaged. Backups start over with a new key: those made before can't be restored without the key in ${aside}.`,
        );
      }
      this.#kept = {
        key: isKey(key) ? key : randomBytes(32).toString("hex"),
        daily: daily === true,
        keep: isKeep(keep) ? keep : KEEP.default,
        since: typeof since === "number" ? since : this.#now(),
      };
      writeKept(this.#settings, this.#kept);
    }
  }

  /** Starts the daily backup's clock; one missed while the server was off is made now. `onMade`: it made one. */
  start(onMade: () => void): void {
    const tick = () => void this.daily().then((made) => made && onMade());
    this.#timer = setInterval(tick, TICK_MS);
    this.#timer.unref();
    tick();
  }

  async close(): Promise<void> {
    if (this.#timer) clearInterval(this.#timer);
    this.#stop.abort();
    await this.#work?.catch(() => {});
    this.#drop();
  }

  view(): AdminBackups {
    const { daily, keep } = this.#kept;
    return {
      daily,
      keep,
      minKeep: KEEP.min,
      maxKeep: KEEP.max,
      // By the server's clock, which may be in another time zone than whoever reads it.
      dailyAt: slot(this.#now(), 1),
      backups: this.#list(),
      ...(daily && this.#failed ? { failed: this.#failed } : {}),
      ...(this.#leftOut.length > 0 ? { leftOut: this.#leftOut } : {}),
    };
  }

  /** Takes effect with the next backup: none is removed by a smaller number alone. True when anything changed. */
  change({ daily = this.#kept.daily, keep = this.#kept.keep }: AdminBackupsChange): boolean {
    if (daily === this.#kept.daily && keep === this.#kept.keep) return false;
    const since = daily && !this.#kept.daily ? this.#now() : this.#kept.since;
    const next: Kept = { ...this.#kept, daily, keep, since };
    writeKept(this.#settings, next);
    this.#kept = next;
    if (!daily) this.#failed = null;
    return true;
  }

  /** Makes a backup now, and removes the oldest past the number kept. */
  create(): Promise<AdminBackup> {
    return this.#alone(async () => {
      this.#ensureDir();
      const snapshot = await this.#options.storage.snapshot();
      const part = this.#part();
      try {
        if (snapshot.damaged.length > 0) {
          this.#log(`Left out of the backup, as their data is damaged: ${snapshot.damaged.join(", ")}`);
        }
        if (snapshot.rooms === 0) throw new BackupRefused(snapshot.damaged.length > 0 ? "all-damaged" : "no-rooms");
        const at = this.#now();
        const about = { server: this.#options.serverId, at, version: SERVER_VERSION };
        // More than are kept now, after the number was lowered: they may be what fills the disk.
        this.#prune(this.#kept.keep);
        const key = Buffer.from(this.#kept.key, "hex");
        await writeBackup(part, snapshot, about, key, this.#guard(), this.#stop.signal);
        const id = idOf(at);
        renameSync(part, this.#fileOf(id));
        this.#failed = null;
        this.#leftOut = snapshot.damaged;
        this.#prune(this.#kept.keep - 1, id);
        return { id, at, size: statSync(this.#fileOf(id)).size };
      } finally {
        snapshot.close();
        this.#remove(part);
      }
    });
  }

  /** Makes the daily backup when it is due. True when it made one. */
  async daily(): Promise<boolean> {
    const { daily, since } = this.#kept;
    const now = this.#now();
    const due = slot(now, 0);
    // Turned on while the clock was ahead: it must not wait for that day to come.
    const turnedOn = since > now ? 0 : since;
    if (!daily || this.#work || due <= turnedOn || this.#done === due) return false;
    // One from a time the clock was ahead must not hold it up until then.
    const failedAt = this.#failed?.at ?? 0;
    if (failedAt >= due && failedAt <= now && now - failedAt < RETRY_MS) return false;
    try {
      // One from a time the clock was ahead says nothing about today.
      if (this.#list().some(({ at }) => at >= due && at <= now)) return false;
      await this.create();
      return true;
    } catch (error) {
      if (this.#stop.signal.aborted) return false;
      if (error instanceof BackupRefused && error.reason === "no-rooms") this.#done = due;
      else {
        const said = error instanceof BackupRefused ? error.reason : null;
        this.#failed = { at: now, reason: said === "no-space" || said === "all-damaged" ? said : "failed" };
        this.#log(`The daily backup failed: ${String(error)}`);
      }
      return false;
    }
  }

  /** Where a backup is, to send it; null when there is none by that id. */
  file(id: string): { readonly path: string; readonly size: number; readonly name: string } | null {
    if (!ID.test(id)) return null;
    const path = this.#fileOf(id);
    const size = statSync(path, { throwIfNoEntry: false })?.size;
    return size === undefined ? null : { path, size, name: `rooms-${id}${FILE}` };
  }

  /** Reads an uploaded backup through and keeps it ready, for `restore`. Nothing of the rooms changes yet. */
  stage(body: AsyncIterable<Buffer>): Promise<{ readonly id: string; readonly at: number; readonly rooms: number }> {
    return this.#alone(async () => {
      this.#drop();
      this.#ensureDir();
      const guard = this.#guard();
      const [upload, file] = [this.#part(), this.#part()];
      const received = createWriteStream(upload, { mode: 0o600 });
      let ready = false;
      let rooms: StagedRooms | null = null;
      try {
        await pipeline(
          body,
          async function* (chunks: AsyncIterable<Buffer>) {
            for await (const chunk of chunks) {
              guard(chunk.length);
              yield chunk;
            }
          },
          received,
          { signal: this.#stop.signal },
        ).finally(() => closed(received));
        rooms = new StagedRooms(file);
        const key = Buffer.from(this.#kept.key, "hex");
        const header = await readBackup(upload, this.#options.serverId, key, rooms, guard, this.#stop.signal);
        const id = randomBytes(16).toString("hex");
        const timer = setTimeout(() => {
          if (this.#staged?.id === id) this.#drop();
        }, STAGED_MS);
        timer.unref();
        this.#staged = { id, file, at: header.at, rooms: header.rooms, timer };
        ready = true;
        return { id, at: header.at, rooms: header.rooms };
      } finally {
        rooms?.close();
        this.#remove(upload);
        if (!ready) this.#remove(file);
      }
    });
  }

  /**
   * Puts the uploaded backup's rooms in place of every room there is. `shown`: the rooms the owner was told would be
   * erased; when there is another one by now, nothing changes and they are asked again. Returns when it was made.
   */
  restore(id: string, shown: readonly string[]): number {
    if (this.#restored?.id === id) return this.#restored.at;
    const staged = this.#staged;
    if (staged?.id !== id) throw new BackupRefused("restore-over");
    const known = new Set(shown);
    if (this.#options.storage.ids().some((room) => !known.has(room))) throw new BackupRefused("rooms-changed");
    // Once in the database's log and once in the database.
    this.#needs(2 * (statSync(staged.file, { throwIfNoEntry: false })?.size ?? 0));
    try {
      this.#options.storage.replace(staged.file);
    } catch (error) {
      throw isFull(error) ? new BackupRefused("no-space") : error;
    }
    this.#drop();
    this.#restored = { id, at: staged.at };
    return staged.at;
  }

  /** The owner said no. */
  forget(id: string): void {
    if (this.#staged?.id === id) this.#drop();
  }

  /** Runs one piece of work at a time, and says when it was the disk that stopped it. */
  async #alone<T>(work: () => Promise<T>): Promise<T> {
    if (this.#work) throw new BackupRefused("busy");
    const mine = work();
    this.#work = mine;
    try {
      return await mine;
    } catch (error) {
      if (error instanceof BackupUnreadable) throw new BackupRefused(error.reason);
      throw isFull(error) ? new BackupRefused("no-space") : error;
    } finally {
      this.#work = null;
    }
  }

  /** Removes the oldest past `keep`, `made` not counted. */
  #prune(keep: number, made?: string): void {
    const now = this.#now();
    const others = this.#list().filter(({ id }) => id !== made);
    // Those dated in the future are from a clock that was wrong, and would never make way for newer ones.
    const byAge = [...others.filter(({ at }) => at <= now), ...others.filter(({ at }) => at > now)];
    for (const { id } of byAge.slice(keep)) this.#remove(this.#fileOf(id));
  }

  #needs(bytes: number): void {
    if ((this.#options.free ?? freeOn)(this.#dir) < DISK_LEFT_BYTES + bytes) throw new BackupRefused("no-space");
  }

  #guard(): DiskGuard {
    let unseen = DISK_LOOK_BYTES;
    return (bytes) => {
      unseen += bytes;
      if (unseen < DISK_LOOK_BYTES) return;
      unseen = 0;
      this.#needs(0);
    };
  }

  /** Also after someone cleared it away by hand while the server ran. */
  #ensureDir(): void {
    mkdirSync(this.#dir, { recursive: true });
  }

  /** The names in the folder: none when it was cleared away. */
  #names(): string[] {
    try {
      return readdirSync(this.#dir);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  }

  #drop(): void {
    if (!this.#staged) return;
    clearTimeout(this.#staged.timer);
    this.#remove(this.#staged.file);
    this.#staged = null;
  }

  #fileOf(id: string): string {
    return join(this.#dir, `${id}${FILE}`);
  }

  #part(): string {
    return join(this.#dir, `${PART}${randomBytes(8).toString("hex")}`);
  }

  #remove(file: string): void {
    try {
      rmSync(file, { force: true });
    } catch (error) {
      this.#log(`Could not remove ${file}: ${String(error)}`);
    }
  }

  /** The newest first. */
  #list(): AdminBackup[] {
    return this.#names()
      .filter((name) => name.endsWith(FILE) && ID.test(name.slice(0, -FILE.length)))
      .sort()
      .reverse()
      .flatMap((name) => {
        const id = name.slice(0, -FILE.length);
        const size = statSync(join(this.#dir, name), { throwIfNoEntry: false })?.size;
        return size === undefined ? [] : [{ id, at: timeOf(id), size }];
      });
  }
}
