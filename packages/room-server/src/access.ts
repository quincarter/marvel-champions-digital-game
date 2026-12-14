/**
 * Who may use the server: people who know its password (`room-access-protocol.ts`). There is no way to run without one:
 * it is `SERVER_PASSWORD`, or one its owner chose in the admin panel, or one the server made at its first start.
 *
 * A token is the password signed with a random key that never leaves the server, so nothing has to be stored per player.
 * It can't be used to guess the password without the key. Each password gets its own key, so a new password turns every
 * token away for good: going back to an old password later does not let its old tokens in again.
 *
 * Where an admin asks for a recovery code or an account too (#1454), the token of someone who showed theirs says which, and
 * who they are on this server. So it is checked when they come in, and again only when the admin asks for more.
 */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { MAX_SERVER_PASSWORD_LENGTH, MIN_SERVER_PASSWORD_LENGTH } from "@mc/sync-worker/room-access-protocol";
import { meetsWhoCanJoin, type ServerPassVia, type WhoCanJoin } from "@mc/sync-worker/server-pass-protocol";
import { readKept, writeKept } from "./kept-file.js";
import { oneTimePassword } from "./one-time-password.js";
import { SignInLimiter } from "./sign-in-limiter.js";

interface Kept {
  readonly key: string;
  /** A slow hash of the password `key` was made for, to see at the next start that it is another one. */
  readonly keyFor: string;
  /** The password the server made; kept although `SERVER_PASSWORD` is set, for when it is taken out again. */
  readonly password: string;
  /** The password its owner chose in the admin panel, used instead of the server's own. */
  readonly own?: string;
}

const isKept = (value: unknown): value is Kept => {
  const { key, keyFor, password, own } = (value ?? {}) as Partial<Kept>;
  return (
    typeof key === "string" &&
    key.length >= 43 &&
    typeof keyFor === "string" &&
    typeof password === "string" &&
    password !== "" &&
    (own === undefined || typeof own === "string")
  );
};

/** The same password typed on two keyboards can arrive as different code points; NFKC makes them one. */
const plain = (password: string): string => password.trim().normalize("NFKC");

const hashFor = (password: string, key: string): string => scryptSync(plain(password), key, 32).toString("base64url");

/** A new key for the password in use. `made`: the one the server made; `own`: the one its owner chose in the panel. */
function newKey(inUse: string, made: string, own?: string): Kept {
  const key = randomBytes(32).toString("base64url");
  return { key, keyFor: hashFor(inUse, key), password: made, ...(own ? { own } : {}) };
}

function keep(file: string, kept: Kept): Kept {
  writeKept(file, kept);
  return kept;
}

/** What `file` holds, with a key that belongs to the password in use: `set`, else the owner's, else the server's own. */
function keptIn(file: string, set: string | undefined): Kept {
  const kept = readKept(file);
  if (kept === undefined) {
    const made = oneTimePassword();
    return keep(file, newKey(set || made, made));
  }
  if (!isKept(kept)) {
    // Nothing in it is needed when the environment sets the password: players only type that one again.
    if (set) return keep(file, newKey(set, oneTimePassword()));
    throw new Error(`${file} is damaged. Delete it to get a new password, or set SERVER_PASSWORD.`);
  }
  const inUse = set || kept.own || kept.password;
  return kept.keyFor === hashFor(inUse, kept.key) ? kept : keep(file, newKey(inUse, kept.password, kept.own));
}

export interface ServerPassword {
  readonly password: string;
  readonly key: string;
  /** The server made it, so its owner has to be told. */
  readonly made: boolean;
}

/** Why a players' password is refused, or null when it is fine. */
export function serverPasswordProblem(password: string): "password-short" | "password-long" | null {
  const length = [...password.trim()].length;
  if (length < MIN_SERVER_PASSWORD_LENGTH) return "password-short";
  return length > MAX_SERVER_PASSWORD_LENGTH ? "password-long" : null;
}

/**
 * The server's password: `SERVER_PASSWORD` (`set`), else the one its owner chose in the panel, else the one the server
 * made. The last two are kept in `file`, made when there is none.
 */
export function serverPassword(file: string, set: string | undefined): ServerPassword {
  const chosen = set?.trim();
  if (chosen && serverPasswordProblem(chosen)) {
    throw new Error(
      `SERVER_PASSWORD must have ${MIN_SERVER_PASSWORD_LENGTH} to ${MAX_SERVER_PASSWORD_LENGTH} characters.`,
    );
  }
  const kept = keptIn(file, chosen);
  return { password: chosen || kept.own || kept.password, key: kept.key, made: !chosen && !kept.own };
}

/** Keeps the password an owner chose in the panel. The one already in use keeps its key, so nobody has to type it again. */
export function choosePassword(file: string, password: string): ServerPassword {
  const now = serverPassword(file, undefined);
  if (plain(password) === plain(now.password)) return now;
  const own = password.trim();
  keep(file, newKey(own, keptIn(file, undefined).password, own));
  return serverPassword(file, undefined);
}

export type AccessAnswer =
  | { readonly ok: true; readonly token: string }
  | { readonly ok: false; readonly waitMs: number };

/** A player the official service vouched for: what they showed, and their id on this server. */
export interface KnownPlayer {
  readonly via: ServerPassVia;
  readonly player: string;
}

/** Whoever has a good token. `player` null: only the password was asked of them. */
export interface Entered {
  readonly player: KnownPlayer | null;
}

/** A known player's token: what they showed, their id, and the server's signature of both, as long as a password's. */
const VIA_BYTE = { code: 1, account: 2 } as const;
const PLAYER_BYTES = 15;
const SIGNATURE_BYTES = 16;

export class RoomAccess {
  #key = "";
  #token: Buffer = Buffer.alloc(0);
  #join: WhoCanJoin = "name";
  readonly #limiter = new SignInLimiter();

  constructor(access: Pick<ServerPassword, "password" | "key">, join: WhoCanJoin = "name") {
    this.change(access, join);
  }

  get join(): WhoCanJoin {
    return this.#join;
  }

  #sign(text: string): Buffer {
    return createHmac("sha256", this.#key).update(plain(text)).digest();
  }

  #signPlayer(said: Buffer): Buffer {
    // The password's own signature is in it, so it ends with that password.
    const signed = createHmac("sha256", this.#key).update("player").update(this.#token).update(said);
    return signed.digest().subarray(0, SIGNATURE_BYTES);
  }

  /** Takes another password, whose new key ends every token given out before, or asks more or less of players. */
  change({ password, key }: Pick<ServerPassword, "password" | "key">, join: WhoCanJoin): void {
    this.#key = key;
    this.#token = this.#sign(password);
    this.#join = join;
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

  /** The token of a player the official service vouched for, who typed the password too. */
  tokenFor({ via, player }: KnownPlayer): string {
    const said = Buffer.concat([Buffer.from([VIA_BYTE[via]]), Buffer.from(player, "base64url")]);
    return Buffer.concat([said, this.#signPlayer(said)]).toString("base64url");
  }

  /** Who has `token`, or null when it is no good, or no longer enough. */
  admits(token: string | null | undefined): Entered | null {
    const given = Buffer.from(token ?? "", "base64url");
    if (given.length !== this.#token.length) return null;
    const player = timingSafeEqual(given, this.#token) ? null : this.#playerOf(given);
    if (player === undefined) return null;
    return meetsWhoCanJoin(player?.via ?? null, this.#join) ? { player } : null;
  }

  #playerOf(given: Buffer): KnownPlayer | undefined {
    const said = given.subarray(0, 1 + PLAYER_BYTES);
    if (!timingSafeEqual(given.subarray(1 + PLAYER_BYTES), this.#signPlayer(said))) return undefined;
    const player = said.subarray(1).toString("base64url");
    return { via: said[0] === VIA_BYTE.account ? "account" : "code", player };
  }
}
