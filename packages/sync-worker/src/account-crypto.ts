/**
 * What the Account object keeps secret, all from the `ACCOUNT_KEY_SECRET` Worker secret through WebCrypto:
 *  - a key-encryption key per account (HKDF-SHA256 of the secret, info bound to the account id) that seals the
 *    account's 256-bit data key with AES-GCM, so the stored row alone is useless and one account's row cannot be
 *    moved to another (the account id is also the GCM additional data);
 *  - the account space's bearer token, a random value (not derived from the secret) sealed the same way, so a sync
 *    request with a valid device session can be handed to the space without the token existing at rest in the clear.
 * Both sealed values carry a key version `kv`, which is part of the HKDF info, so the derivation can change later.
 * Rotating the secret therefore only means re-sealing these two values per account (AccountLogic does it on the
 * account's next use, trying `ACCOUNT_KEY_SECRET_PREVIOUS` when the current secret cannot open them).
 */

/** The key version new seals use. It is in the HKDF info, so a value only opens with the version it carries. */
export const KEY_VERSION = 1;

const SALT = new TextEncoder().encode("mc-account-v1");
const text = (value: string) => new TextEncoder().encode(value);

export interface SealedKey {
  /** Standard base64, 12 bytes. */
  readonly iv: string;
  /** Standard base64: the AES-GCM output (key plus 16-byte tag). */
  readonly ct: string;
}

export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function fromBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (ch) => ch.charCodeAt(0));
}

export function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function derive(secret: string, info: string, bytes: number): Promise<Uint8Array> {
  const base = await crypto.subtle.importKey("raw", text(secret), "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt: SALT, info: text(info) },
    base,
    bytes * 8,
  );
  return new Uint8Array(bits);
}

async function keyEncryptionKey(secret: string, accountId: string, kv: number): Promise<CryptoKey> {
  const raw = await derive(secret, `kek:v${kv}:${accountId}`, 32);
  return crypto.subtle.importKey("raw", raw as BufferSource, "AES-GCM", false, ["encrypt", "decrypt"]);
}

/** A fresh random 256-bit data key. */
export function newDataKey(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(32));
}

/** A fresh random 256-bit value, as the 43-character unpadded base64url a sync space's bearer token is. */
export function newSpaceToken(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

/** What a sealed value is, so the account's two sealed rows cannot be swapped for each other (GCM additional data). */
type Purpose = "data-key" | "space-token";

async function seal(
  secret: string,
  accountId: string,
  purpose: Purpose,
  plain: Uint8Array,
  kv: number,
): Promise<SealedKey> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource, additionalData: text(`${purpose}:${accountId}`) as BufferSource },
    await keyEncryptionKey(secret, accountId, kv),
    plain as BufferSource,
  );
  return { iv: toBase64(iv), ct: toBase64(new Uint8Array(ct)) };
}

async function unseal(
  secret: string,
  accountId: string,
  purpose: Purpose,
  sealed: SealedKey,
  kv: number,
): Promise<Uint8Array | null> {
  try {
    const raw = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: fromBase64(sealed.iv) as BufferSource,
        additionalData: text(`${purpose}:${accountId}`) as BufferSource,
      },
      await keyEncryptionKey(secret, accountId, kv),
      fromBase64(sealed.ct) as BufferSource,
    );
    return new Uint8Array(raw);
  } catch {
    return null;
  }
}

export const sealDataKey = (secret: string, accountId: string, dataKey: Uint8Array, kv = KEY_VERSION) =>
  seal(secret, accountId, "data-key", dataKey, kv);

/** The data key, or `null` when the secret, key version or account id is not the one it was sealed with. */
export const openDataKey = (secret: string, accountId: string, sealed: SealedKey, kv = KEY_VERSION) =>
  unseal(secret, accountId, "data-key", sealed, kv);

export const sealSpaceToken = (secret: string, accountId: string, token: string, kv = KEY_VERSION) =>
  seal(secret, accountId, "space-token", text(token), kv);

/** The space's bearer token, or `null` when the secret, key version or account id is not the one it was sealed with. */
export async function openSpaceToken(
  secret: string,
  accountId: string,
  sealed: SealedKey,
  kv = KEY_VERSION,
): Promise<string | null> {
  const bytes = await unseal(secret, accountId, "space-token", sealed, kv);
  return bytes ? new TextDecoder().decode(bytes) : null;
}
