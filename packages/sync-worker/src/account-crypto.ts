/**
 * What the Account object keeps secret, all from the `ACCOUNT_KEY_SECRET` Worker secret through WebCrypto:
 *  - a key-encryption key per account (HKDF-SHA256 of the secret, info bound to the account id) that seals the
 *    account's 256-bit data key with AES-GCM, so the stored row alone is useless and one account's row cannot be
 *    moved to another (the account id is also the GCM additional data);
 *  - the account space's bearer token, derived (HKDF) rather than stored, so a sync request with a valid device
 *    session can be handed to the space without the token existing anywhere at rest.
 * Rotating the secret makes every account's data key unreadable, so it is set once and kept.
 */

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

async function keyEncryptionKey(secret: string, accountId: string): Promise<CryptoKey> {
  const raw = await derive(secret, `kek:${accountId}`, 32);
  return crypto.subtle.importKey("raw", raw as BufferSource, "AES-GCM", false, ["encrypt", "decrypt"]);
}

/** A fresh random 256-bit data key. */
export function newDataKey(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(32));
}

export async function sealDataKey(secret: string, accountId: string, dataKey: Uint8Array): Promise<SealedKey> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource, additionalData: text(accountId) as BufferSource },
    await keyEncryptionKey(secret, accountId),
    dataKey as BufferSource,
  );
  return { iv: toBase64(iv), ct: toBase64(new Uint8Array(ct)) };
}

/** The data key, or `null` when the secret or account id is not the one it was sealed with. */
export async function openDataKey(secret: string, accountId: string, sealed: SealedKey): Promise<Uint8Array | null> {
  try {
    const raw = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64(sealed.iv) as BufferSource, additionalData: text(accountId) as BufferSource },
      await keyEncryptionKey(secret, accountId),
      fromBase64(sealed.ct) as BufferSource,
    );
    return new Uint8Array(raw);
  } catch {
    return null;
  }
}

/** The bearer token the account's sync space was created with: 32 derived bytes in unpadded base64url (43 characters). */
export async function deriveSpaceToken(secret: string, accountId: string): Promise<string> {
  return toBase64Url(await derive(secret, `space-token:${accountId}`, 32));
}
