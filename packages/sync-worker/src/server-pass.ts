/**
 * Makes the passes of `server-pass-protocol.ts`. The signing key and each player's id on a server come from the
 * `ACCOUNT_KEY_SECRET` Worker secret, each by its own HKDF `info`, so there is no other secret to set. A new secret makes
 * a new key, which room servers fetch by themselves, and gives every player another id on each server.
 */
import { toBase64Url } from "./account-crypto.js";
import { MIN_ACCOUNT_SECRET_LENGTH } from "./account-protocol.js";
import type { Env } from "./env.js";
import {
  SERVER_PASS_TTL_MS,
  signServerPass,
  type ServerPass,
  type ServerPassKey,
  type ServerPassVia,
} from "./server-pass-protocol.js";

const text = (value: string) => new TextEncoder().encode(value);
/** An Ed25519 private key in PKCS #8 is these bytes and then its 32-byte seed (RFC 8410). */
const PKCS8_PREFIX = [0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20];

const secretOf = (env: Env): string | null =>
  (env.ACCOUNT_KEY_SECRET ?? "").length >= MIN_ACCOUNT_SECRET_LENGTH ? env.ACCOUNT_KEY_SECRET! : null;

/** Whether this service can make passes at all. */
export const serverPassesOn = (env: Env): boolean => secretOf(env) !== null;

async function derive(secret: string, info: string, bytes: number): Promise<Uint8Array> {
  const base = await crypto.subtle.importKey("raw", text(secret), "HKDF", false, ["deriveBits"]);
  const hkdf = { name: "HKDF", hash: "SHA-256", salt: text("mc-server-pass-v1"), info: text(info) };
  return new Uint8Array(await crypto.subtle.deriveBits(hkdf, base, bytes * 8));
}

async function signingKey(secret: string): Promise<CryptoKey> {
  const pkcs8 = Uint8Array.from([...PKCS8_PREFIX, ...(await derive(secret, "signing-key", 32))]);
  return crypto.subtle.importKey("pkcs8", pkcs8, "Ed25519", true, ["sign"]);
}

/** Null when passes are off. */
export async function publicServerPassKey(env: Env): Promise<ServerPassKey | null> {
  const secret = secretOf(env);
  if (!secret) return null;
  const { x } = (await crypto.subtle.exportKey("jwk", await signingKey(secret))) as JsonWebKey;
  return x ? { key: x } : null;
}

/** A pass to `server` for whoever uses the sync space `spaceId`. Null when passes are off. */
export async function makeServerPass(
  env: Env,
  pass: { readonly server: string; readonly spaceId: string; readonly via: ServerPassVia },
  now: number,
  randomBytes: (n: number) => Uint8Array,
): Promise<ServerPass | null> {
  const secret = secretOf(env);
  if (!secret) return null;
  const { server, spaceId, via } = pass;
  const player = toBase64Url(await derive(secret, `player:${server}:${spaceId}`, 15));
  const claims = { server, player, via, id: toBase64Url(randomBytes(16)), expiresAt: now + SERVER_PASS_TTL_MS };
  return { pass: await signServerPass(claims, await signingKey(secret)) };
}
