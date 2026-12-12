/**
 * Who may use the server: people who know its password (`room-access-protocol.ts`). There is no way to run without one:
 * it is `SERVER_PASSWORD`, or one the server makes at its first start and keeps in the data folder.
 *
 * A token is the password signed with a random key that never leaves the server, so nothing has to be stored per player
 * and a new password turns every token away. It can't be used to guess the password without the key.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { MAX_SERVER_PASSWORD_LENGTH, MIN_SERVER_PASSWORD_LENGTH } from "@mc/sync-worker/room-access-protocol";
import { oneTimePassword } from "./admin/passwords.js";
import { SignInLimiter } from "./admin/sign-in-limiter.js";

interface Kept {
  readonly key: string;
  /** The password the server made; kept although `SERVER_PASSWORD` is set, for when it is taken out again. */
  readonly password: string;
}

const isKept = (value: unknown): value is Kept => {
  const { key, password } = (value ?? {}) as Partial<Kept>;
  return typeof key === "string" && key.length >= 43 && typeof password === "string" && password !== "";
};

function keptIn(file: string): Kept {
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
    if (!isKept(kept)) throw new Error(`${file} is damaged. Delete it to get a new password.`);
    return kept;
  }
  const made: Kept = { key: randomBytes(32).toString("base64url"), password: oneTimePassword() };
  writeFileSync(file, JSON.stringify(made), { mode: 0o600, flag: "wx" });
  return made;
}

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
    const length = [...chosen].length;
    if (length < MIN_SERVER_PASSWORD_LENGTH || length > MAX_SERVER_PASSWORD_LENGTH) {
      throw new Error(
        `SERVER_PASSWORD must have ${MIN_SERVER_PASSWORD_LENGTH} to ${MAX_SERVER_PASSWORD_LENGTH} characters.`,
      );
    }
  }
  const kept = keptIn(file);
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
    // The same password typed on two keyboards can arrive as different code points; NFKC makes them one.
    this.#sign = (text) => createHmac("sha256", key).update(text.trim().normalize("NFKC")).digest();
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
