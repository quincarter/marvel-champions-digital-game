/**
 * The admin port's own storage, `admin.sqlite`: the users who may sign in, their sessions, and the log of what they
 * did. It is a separate file from `rooms.sqlite`, so a copy of the rooms never holds a password hash or a session.
 *
 * Nothing here is cached: every request reads the file, so the `reset-admin` command (another process) and a user being
 * turned off take effect at once.
 */

import { createHash, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

/** An owner may do everything; a moderator manages people, rooms and chat. */
export type AdminRole = "owner" | "moderator";
export const isAdminRole = (value: unknown): value is AdminRole => value === "owner" || value === "moderator";

/** User names are lower case: letters, digits, dots, dashes and underscores, 2 to 32 of them. */
export const USER_NAME_PATTERN = /^[a-z0-9][a-z0-9._-]{1,31}$/;

export interface AdminUser {
  readonly name: string;
  readonly role: AdminRole;
  /** Turned off: the user is kept, but cannot sign in. */
  readonly disabled: boolean;
  /** The password is a one-time one: nothing opens until they choose their own. */
  readonly mustChange: boolean;
  readonly createdAt: number;
  readonly lastSignInAt?: number;
}

export type AdminAction =
  | "sign-in"
  | "change-password"
  | "add-user"
  | "change-role"
  | "turn-off-user"
  | "turn-on-user"
  | "reset-password"
  | "remove-user";

export interface AdminLogEntry {
  readonly id: number;
  readonly at: number;
  /** The user who did it, or "server" for the server's own command line. */
  readonly actor: string;
  readonly action: AdminAction;
  readonly target?: string;
}

/** A session ends this long after its last use, and this long after it began whatever happens. */
export const SESSION_IDLE_MS = 24 * 60 * 60_000;
export const SESSION_MAX_MS = 7 * 24 * 60 * 60_000;
/** A session's last use is written at most this often, so a page that polls does not write on every request. */
const TOUCH_EVERY_MS = 5 * 60_000;
export const LOG_KEPT_MS = 90 * 24 * 60 * 60_000;
export const LOG_PAGE = 100;

interface UserRow {
  name: string;
  role: string;
  disabled: number;
  must_change: number;
  hash: string;
  created_at: number;
  last_sign_in_at: number | null;
}

const userOf = (row: UserRow): AdminUser => ({
  name: row.name,
  role: row.role === "owner" ? "owner" : "moderator",
  disabled: row.disabled !== 0,
  mustChange: row.must_change !== 0,
  createdAt: Number(row.created_at),
  ...(row.last_sign_in_at !== null ? { lastSignInAt: Number(row.last_sign_in_at) } : {}),
});

/** Only a token's hash is stored, so reading the file does not let anyone in. */
const tokenHash = (token: string): string => createHash("sha256").update(token).digest("base64url");

class NoOwnerLeft extends Error {}

export class AdminStore {
  private readonly db: DatabaseSync;

  /** `path` is a file, or ":memory:" (tests). */
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS users (
        name TEXT PRIMARY KEY, role TEXT NOT NULL, disabled INTEGER NOT NULL DEFAULT 0,
        must_change INTEGER NOT NULL, hash TEXT NOT NULL, created_at INTEGER NOT NULL, last_sign_in_at INTEGER
      ) STRICT;
      CREATE TABLE IF NOT EXISTS sessions (
        hash TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users (name) ON DELETE CASCADE,
        created_at INTEGER NOT NULL, used_at INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS log (
        id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT
      ) STRICT;
    `);
  }

  /**
   * Runs `run` with the file locked against every other writer, and undoes what it wrote when it throws. Whatever must
   * still be true when a write lands is checked inside: `reset-admin` is another process and can write at any moment.
   */
  atomically<T>(run: () => T): T {
    const nested = this.db.isTransaction;
    this.db.exec(nested ? "SAVEPOINT nested" : "BEGIN IMMEDIATE");
    let done = false;
    try {
      const result = run();
      done = true;
      return result;
    } finally {
      if (nested) this.db.exec(done ? "RELEASE nested" : "ROLLBACK TO nested; RELEASE nested");
      else this.db.exec(done ? "COMMIT" : "ROLLBACK");
    }
  }

  users(): AdminUser[] {
    return (this.db.prepare("SELECT * FROM users ORDER BY created_at, name").all() as unknown as UserRow[]).map(userOf);
  }

  user(name: string): AdminUser | null {
    const row = this.row(name);
    return row ? userOf(row) : null;
  }

  /** The stored password hash, for a sign-in to check against. */
  passwordHash(name: string): string | null {
    return this.row(name)?.hash ?? null;
  }

  /** Adds a user with a one-time password; false when the name is taken. */
  addUser(name: string, role: AdminRole, hash: string, now: number): boolean {
    const added = this.db
      .prepare("INSERT OR IGNORE INTO users (name, role, must_change, hash, created_at) VALUES (?, ?, 1, ?, ?)")
      .run(name, role, hash, now);
    return Number(added.changes) > 0;
  }

  /** Stores a new password and signs the user out everywhere. `oneTime` makes them choose their own next. */
  setPassword(name: string, hash: string, oneTime: boolean): void {
    this.atomically(() => {
      this.db.prepare("UPDATE users SET hash = ?, must_change = ? WHERE name = ?").run(hash, oneTime ? 1 : 0, name);
      this.endSessions(name);
    });
  }

  /** Changes a user's role, or turns them off or on. False, changing nothing, when it would leave no owner. */
  updateUser(name: string, change: { readonly role?: AdminRole; readonly disabled?: boolean }): boolean {
    return this.keepingAnOwner(() => {
      const { role, disabled } = change;
      if (role !== undefined) this.db.prepare("UPDATE users SET role = ? WHERE name = ?").run(role, name);
      if (disabled !== undefined) {
        this.db.prepare("UPDATE users SET disabled = ? WHERE name = ?").run(disabled ? 1 : 0, name);
        if (disabled) this.endSessions(name);
      }
    });
  }

  /** False, changing nothing, when it would leave no owner. */
  removeUser(name: string): boolean {
    return this.keepingAnOwner(() => {
      this.db.prepare("DELETE FROM users WHERE name = ?").run(name);
    });
  }

  /** Starts a session and returns its token, the only time it is known. */
  startSession(name: string, now: number): string {
    const token = randomBytes(32).toString("base64url");
    this.atomically(() => {
      this.db
        .prepare("DELETE FROM sessions WHERE used_at <= ? OR created_at <= ?")
        .run(now - SESSION_IDLE_MS, now - SESSION_MAX_MS);
      this.db
        .prepare("INSERT INTO sessions (hash, user, created_at, used_at) VALUES (?, ?, ?, ?)")
        .run(tokenHash(token), name, now, now);
    });
    return token;
  }

  noteSignIn(name: string, now: number): void {
    this.db.prepare("UPDATE users SET last_sign_in_at = ? WHERE name = ?").run(now, name);
    this.log(name, "sign-in", now);
  }

  /** Who a token belongs to, or null when it is unknown, over, or its user is turned off. */
  session(token: string, now: number): AdminUser | null {
    const hash = tokenHash(token);
    const row = this.db.prepare("SELECT user, created_at, used_at FROM sessions WHERE hash = ?").get(hash) as
      | { user: string; created_at: number; used_at: number }
      | undefined;
    if (!row) return null;
    const user = this.user(row.user);
    const idle = now - Number(row.used_at);
    if (!user || user.disabled || idle >= SESSION_IDLE_MS || now - Number(row.created_at) >= SESSION_MAX_MS) {
      this.endSession(token);
      return null;
    }
    if (idle >= TOUCH_EVERY_MS) this.db.prepare("UPDATE sessions SET used_at = ? WHERE hash = ?").run(now, hash);
    return user;
  }

  endSession(token: string): void {
    this.db.prepare("DELETE FROM sessions WHERE hash = ?").run(tokenHash(token));
  }

  log(actor: string, action: AdminAction, now: number, target?: string): void {
    this.db.prepare("DELETE FROM log WHERE at <= ?").run(now - LOG_KEPT_MS);
    this.db
      .prepare("INSERT INTO log (at, actor, action, target) VALUES (?, ?, ?, ?)")
      .run(now, actor, action, target ?? null);
  }

  /** The newest entries first, a page at a time; `before` is the last id of the page before. */
  logPage(now: number, before: number = Number.MAX_SAFE_INTEGER): AdminLogEntry[] {
    const rows = this.db
      .prepare("SELECT * FROM log WHERE id < ? AND at > ? ORDER BY id DESC LIMIT ?")
      .all(before, now - LOG_KEPT_MS, LOG_PAGE) as unknown as {
      id: number;
      at: number;
      actor: string;
      action: AdminAction;
      target: string | null;
    }[];
    return rows.map(({ id, at, actor, action, target }) => ({
      id: Number(id),
      at: Number(at),
      actor,
      action,
      ...(target !== null ? { target } : {}),
    }));
  }

  close(): void {
    this.db.close();
  }

  private row(name: string): UserRow | undefined {
    return this.db.prepare("SELECT * FROM users WHERE name = ?").get(name) as UserRow | undefined;
  }

  private endSessions(name: string): void {
    this.db.prepare("DELETE FROM sessions WHERE user = ?").run(name);
  }

  /** Runs a change unless it would leave nobody able to manage the server: no owner who can sign in. */
  private keepingAnOwner(change: () => void): boolean {
    try {
      this.atomically(() => {
        change();
        const owners = this.db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'owner' AND disabled = 0").get();
        if (Number((owners as { n: number }).n) === 0) throw new NoOwnerLeft();
      });
      return true;
    } catch (error) {
      if (error instanceof NoOwnerLeft) return false;
      throw error;
    }
  }
}
