/**
 * The device session an account sign-in leaves on this device (issue #1159 phase 3), and the sync credentials made from
 * it. A later start reads it back and syncs with no Clerk and no sign-in step: the session token is the bearer for the
 * account's own space, the data key seals the saves.
 *
 * Stored under `mcsync.account`, deliberately NOT `mc-*` (like the recovery code, `sync-credentials.ts`): every `mc-*`
 * localStorage key travels in a save export and would itself be synced, copying the session and the data key into
 * backups and onto every device's record store.
 */
import { parseSessionToken, type AccountSession } from "@mc/sync-worker/account-protocol";
import {
  clearSyncCode,
  fromBase64Url,
  loadSyncCode,
  type CodeStorage,
  type SyncCredentials,
} from "../sync-credentials.js";

export const ACCOUNT_SESSION_STORAGE_KEY = "mcsync.account";

export interface StoredAccountSession {
  /** `mca.<accountId>.<deviceId>.<secret>`. */
  readonly token: string;
  readonly accountId: string;
  readonly spaceId: string;
  /** The raw 256-bit data key, standard base64. */
  readonly dataKey: string;
  /**
   * Set while this sign-in is replacing a recovery-code link: the session is stored first, then the code is dropped,
   * then this flag is cleared. A start that finds it still set (a crash in between) finishes the switch
   * (`reconcileAccountTransition`), so the code and the account are never both live.
   */
  readonly pendingReplace?: true;
  /**
   * With `pendingReplace`: the recovery code (ungrouped) the player agreed to replace. A start finishes the switch only
   * while that code (or none) is still the stored one: a different code stored since (another tab's join) was never
   * agreed to, so the session is dropped instead (Codex review, PR #1423).
   */
  readonly replacesCode?: string;
}

const SPACE_ID = /^[0-9a-f]{32}$/;
const SALT = "mc-account/v1";
const INFO_RECORD_KEY = "mc-account/v1/record-key-hmac";
const utf8 = new TextEncoder();

function standardToBytes(value: string): Uint8Array | null {
  try {
    return fromBase64Url(value.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""));
  } catch {
    return null;
  }
}

/** What to keep from the Worker's answer to `POST /auth/session`. */
export function storedSessionOf(session: AccountSession): StoredAccountSession {
  return {
    token: session.sessionToken,
    accountId: session.accountId,
    spaceId: session.spaceId,
    dataKey: session.dataKey,
  };
}

/** A well-formed session, or null. Checked here because storage is the one place this could have been edited. */
export function parseStoredSession(value: unknown): StoredAccountSession | null {
  if (typeof value !== "object" || value === null) return null;
  const { token, accountId, spaceId, dataKey } = value as Record<string, unknown>;
  if (typeof token !== "string" || typeof accountId !== "string" || typeof spaceId !== "string") return null;
  if (typeof dataKey !== "string") return null;
  const parsed = parseSessionToken(token);
  if (!parsed || parsed.accountId !== accountId || !SPACE_ID.test(spaceId)) return null;
  if (standardToBytes(dataKey)?.length !== 32) return null;
  const record = value as Record<string, unknown>;
  if (record.pendingReplace !== true) return { token, accountId, spaceId, dataKey };
  // A marker with no code (or a damaged one) names no agreed code: `reconcileAccountTransition` drops its session.
  const replacesCode = record.replacesCode;
  return typeof replacesCode === "string"
    ? { token, accountId, spaceId, dataKey, pendingReplace: true, replacesCode }
    : { token, accountId, spaceId, dataKey, pendingReplace: true };
}

export function loadAccountSession(storage: CodeStorage): StoredAccountSession | null {
  try {
    const raw = storage.getItem(ACCOUNT_SESSION_STORAGE_KEY);
    return raw ? parseStoredSession(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/** `false` when storage refused it (private mode): the sign-in then cannot be kept and is not offered as done. */
export function saveAccountSession(storage: CodeStorage, session: StoredAccountSession): boolean {
  try {
    storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, JSON.stringify(session));
    return true;
  } catch {
    return false;
  }
}

export function clearAccountSession(storage: CodeStorage): void {
  try {
    storage.removeItem(ACCOUNT_SESSION_STORAGE_KEY);
  } catch {
    // Nothing to clear if storage is unreachable.
  }
}

/**
 * The sync engine's credentials for an account device: the session token as bearer, the data key as the content key,
 * and a record-name MAC key derived from the data key (HKDF, its own info string, so the two keys are independent).
 * Throws when WebCrypto is missing. There is no recovery code behind an account link: `recoveryCode` is empty.
 */
export async function accountCredentials(session: StoredAccountSession): Promise<SyncCredentials> {
  const raw = standardToBytes(session.dataKey);
  if (raw?.length !== 32) throw new Error("The account's data key is damaged.");
  const bytes = raw as Uint8Array<ArrayBuffer>;
  const contentKey = await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
  const material = await crypto.subtle.importKey("raw", bytes, "HKDF", false, ["deriveKey"]);
  const recordKeyKey = await crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: utf8.encode(SALT), info: utf8.encode(INFO_RECORD_KEY) },
    material,
    { name: "HMAC", hash: "SHA-256", length: 256 },
    false,
    ["sign"],
  );
  return { recoveryCode: "", spaceId: session.spaceId, token: session.token, contentKey, recordKeyKey };
}

/** The credentials of the stored session, or null when there is none (or it can't be used). Never touches the network. */
export async function storedAccountCredentials(storage: CodeStorage): Promise<SyncCredentials | null> {
  const session = loadAccountSession(storage);
  if (!session) return null;
  try {
    return await accountCredentials(session);
  } catch {
    return null;
  }
}

/**
 * Finishes a code-to-account switch a crash cut short. The account was chosen (the player confirmed the replace and the
 * Worker had made the session before it was stored with `pendingReplace`), so the recovery-code link is dropped and the
 * marker cleared, but only while the stored code is still the one the player agreed to replace (`replacesCode`) or
 * there is none. A different code stored since (another tab joined or set up while this sign-in was pending, then this
 * tab closed before linking) was never agreed to: it stays, and the marked session is dropped instead, its token
 * answered for the caller to revoke (best effort). Run by the sync service under the tabs' lock (at `start()` and in
 * `linkAccount`), before it reads the code; idempotent, local storage only. A session with no marker is left alone: a
 * code beside it is then the player's own later choice, not a half-done switch.
 */
export function reconcileAccountTransition(storage: CodeStorage): { readonly dropped: string } | null {
  const session = loadAccountSession(storage);
  if (!session?.pendingReplace) return null;
  const code = loadSyncCode(storage);
  if (code !== null && code !== session.replacesCode) {
    clearAccountSession(storage);
    return { dropped: session.token };
  }
  if (code !== null) clearSyncCode(storage);
  const { pendingReplace: _pending, replacesCode: _code, ...settled } = session;
  saveAccountSession(storage, settled);
  return null;
}
