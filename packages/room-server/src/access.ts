/**
 * Who may use the server: people who know its password (`room-access-protocol.ts`). There is no way to run without one:
 * it is `SERVER_PASSWORD`, or one the server makes at its first start and keeps in the data folder.
 *
 * A token is the password signed with a random key that never leaves the server, so nothing has to be stored per player.
 * It can't be used to guess the password without the key. Each password gets its own key, so a new password turns every
 * token away for good: going back to an old password later does not let its old tokens in again.
 */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { closeSync, fsyncSync, openSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { MAX_SERVER_PASSWORD_LENGTH, MIN_SERVER_PASSWORD_LENGTH } from "@mc/sync-worker/room-access-protocol";
import { oneTimePassword } from "./one-time-password.js";
import { SignInLimiter } from "./sign-in-limiter.js";

interface Kept {
  readonly key: string;
  /** A slow hash of the password `key` was made for, to see at the next start that it is another one. */
  readonly keyFor: string;
  /** The password the server made; kept although `SERVER_PASSWORD` is set, for when it is taken out again. */
  readonly password: string;
}

const isKept = (value: unknown): value is Kept => {
  const { key, keyFor, password } = (value ?? {}) as Partial<Kept>;
  return (
    typeof key === "string" &&
    key.length >= 43 &&
    typeof keyFor === "string" &&
    typeof password === "string" &&
    password !== ""
  );
};

/** The same password typed on two keyboards can arrive as different code points; NFKC makes them one. */
const plain = (password: string): string => password.trim().normalize("NFKC");

const hashFor = (password: string, key: string): string => scryptSync(plain(password), key, 32).toString("base64url");

/** A new key for the password in use; `made`: the password the server made. */
function newKey(inUse: string, made: string): Kept {
  const key = randomBytes(32).toString("base64url");
  return { key, keyFor: hashFor(inUse, key), password: made };
}

/** Written beside the file, down to the disk, and only then moved over it: a power loss leaves the old one or the new. */
function keep(file: string, kept: Kept): Kept {
  const written = openSync(`${file}.new`, "w", 0o600);
  try {
    writeFileSync(written, JSON.stringify(kept));
    fsyncSync(written);
  } finally {
    closeSync(written);
  }
  renameSync(`${file}.new`, file);
  return kept;
}

/** What `file` holds, with a key that belongs to the password in use: `chosen`, or the one the server made. */
function keptIn(file: string, chosen: string | undefined): Kept {
  let text: string | null = null;
  try {
    text = readFileSync(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  if (text !== null) {
    let kept: unknown;
    try {
      kept = JSON.parse(text);
    } catch {
      // Cut short, by a power loss say.
    }
    if (!isKept(kept)) {
      // Nothing in it is needed when the owner chose the password: players only type that one again.
      if (chosen) return keep(file, newKey(chosen, oneTimePassword()));
      throw new Error(`${file} is damaged. Delete it to get a new password, or set SERVER_PASSWORD.`);
    }
    const inUse = chosen || kept.password;
    return kept.keyFor === hashFor(inUse, kept.key) ? kept : keep(file, newKey(inUse, kept.password));
  }
  const made = oneTimePassword();
  return keep(file, newKey(chosen || made, made));
}

const GUIDE_EXAMPLES: ReadonlySet<string> = new Set(["choose a password", "choose a password for your players"]);

export interface ServerPassword {
  readonly password: string;
  readonly key: string;
  /** The server made it, so its owner has to be told. */
  readonly made: boolean;
}

/** The server's password: the owner's own (`SERVER_PASSWORD`), else the one kept in `file`, made when there is none. */
export function serverPassword(file: string, own: string | undefined): ServerPassword {
  const chosen = own?.trim();
  if (chosen) {
    // Once in the guide's examples: whoever kept one has a password anybody can read.
    if (GUIDE_EXAMPLES.has(chosen.toLowerCase())) {
      throw new Error(
        "SERVER_PASSWORD is still the guide's example. Choose your own, or leave it out to have one made.",
      );
    }
    const length = [...chosen].length;
    if (length < MIN_SERVER_PASSWORD_LENGTH || length > MAX_SERVER_PASSWORD_LENGTH) {
      throw new Error(
        `SERVER_PASSWORD must have ${MIN_SERVER_PASSWORD_LENGTH} to ${MAX_SERVER_PASSWORD_LENGTH} characters.`,
      );
    }
  }
  const kept = keptIn(file, chosen);
  return { password: chosen || kept.password, key: kept.key, made: !chosen };
}

export type AccessAnswer =
  | { readonly ok: true; readonly token: string }
  | { readonly ok: false; readonly waitMs: number };

export class RoomAccess {
  readonly #sign: (text: string) => Buffer;
  readonly #token: Buffer;
  readonly #limiter = new SignInLimiter();

  constructor({ password, key }: Pick<ServerPassword, "password" | "key">) {
    this.#sign = (text) => createHmac("sha256", key).update(plain(text)).digest();
    this.#token = this.#sign(password);
  }

  /** A typed password: its token, or a refusal and how long to wait when the address has no tries left. */
  signIn(password: string, address: string, now: number): AccessAnswer {
    const waitMs = this.#limiter.take(address, now);
    if (waitMs > 0) return { ok: false, waitMs };
    // Both sides are 32-byte signatures, so the time taken says nothing about the password.
    if (!timingSafeEqual(this.#sign(password), this.#token)) return { ok: false, waitMs: 0 };
    this.#limiter.giveBack(address);
    return { ok: true, token: this.#token.toString("base64url") };
  }

  admits(token: string | null | undefined): boolean {
    const given = Buffer.from(token ?? "", "base64url");
    return given.length === this.#token.length && timingSafeEqual(given, this.#token);
  }
}
