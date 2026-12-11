/**
 * Admin passwords: Argon2id through Node's own `crypto.argon2` (Node 24.7 and later), at the settings OWASP's password
 * storage guide gives as its first choice (19 MiB, 2 passes, 1 lane). A stored hash carries its own settings, so they
 * can be raised later without breaking the passwords already stored.
 */

// `argon2` is read off the namespace: named in the import, an older Node would refuse to start the players' port too.
import * as crypto from "node:crypto";

const { randomBytes, randomInt, timingSafeEqual } = crypto;

/** Whether this Node can hash passwords at all; without it there is no admin port. */
export const canHashPasswords = (): boolean => typeof crypto.argon2 === "function";

const MEMORY_KIB = 19_456;
const PASSES = 2;
const LANES = 1;
const TAG_BYTES = 32;
const SALT_BYTES = 16;

export const MIN_PASSWORD_LENGTH = 12;
/** Long enough for any passphrase; keeps a sign-in from hashing a huge body. */
export const MAX_PASSWORD_LENGTH = 128;

/** No 0, 1, I, L, O or U: a one-time password is read off a screen and typed. 30 letters, so 20 hold about 98 bits. */
const ONE_TIME_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const ONE_TIME_GROUPS = 4;
const ONE_TIME_GROUP_LENGTH = 5;

function derive(password: string, salt: Uint8Array, memory: number, passes: number, parallelism: number) {
  return new Promise<Buffer>((resolve, reject) => {
    // The same password typed on two keyboards can arrive as different code points; NFKC makes them one.
    const message = password.normalize("NFKC");
    crypto.argon2(
      "argon2id",
      { message, nonce: salt, parallelism, tagLength: TAG_BYTES, memory, passes },
      (error, derived) => (error ? reject(error) : resolve(derived)),
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const tag = await derive(password, salt, MEMORY_KIB, PASSES, LANES);
  return ["argon2id", MEMORY_KIB, PASSES, LANES, salt.toString("base64url"), tag.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [kind, memory, passes, lanes, salt, tag] = stored.split("$");
  if (kind !== "argon2id" || !salt || !tag) return false;
  const expected = Buffer.from(tag, "base64url");
  const actual = await derive(password, Buffer.from(salt, "base64url"), Number(memory), Number(passes), Number(lanes));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** A random password in four groups of five, shown once and replaced at the first sign-in. */
export function oneTimePassword(): string {
  const letter = () => ONE_TIME_ALPHABET[randomInt(ONE_TIME_ALPHABET.length)];
  const group = () => Array.from({ length: ONE_TIME_GROUP_LENGTH }, letter).join("");
  return Array.from({ length: ONE_TIME_GROUPS }, group).join("-");
}

/** Why a new password is refused, or null when it is fine. Length counts characters, not UTF-16 units. */
export function passwordProblem(password: string): "too-short" | "too-long" | null {
  const length = [...password].length;
  if (length < MIN_PASSWORD_LENGTH) return "too-short";
  return length > MAX_PASSWORD_LENGTH ? "too-long" : null;
}
