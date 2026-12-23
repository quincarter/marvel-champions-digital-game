/**
 * The account logic (GitHub issue #1159), over the plain storage interface so tests back it with a Map.
 *
 * `AccountLogic` is one account (the Durable Object named by its `accountId`). Rows:
 *   `meta`   accountId, the account's sync space id, linked sign-in identities (`clerk:<user id>`), the key version
 *            `kv`, and the data key and the space's bearer token (random) sealed under the Worker secret
 *            (see account-crypto.ts)
 *   `removals` sign-in method ids whose removal may still be landing at Clerk, each with when to forget it
 *   `d:<id>` one device session: the SHA-256 of its token (never the token), platform, name, createdAt, lastSeen
 *            `deleting` is set when the owner asks to delete the account (see `beginDelete`): from then on only the
 *            delete route authenticates, and `finishDelete` clears the whole object
 *   `deleted` the tombstone `finishDelete` leaves in place of everything else: `open` refuses the id for good, so a
 *            sign-in that resolved the id before the deletion finished cannot make the account again. Account ids are
 *            random and never reused, so it blocks nobody else. It is written before the other rows go and every
 *            reader checks it first, so a deletion that fails part-way never leaves the old rows without it.
 * `AccountDirectoryLogic` is one sign-in identity (the object named by `clerk:<user id>`): one row, the account id it
 * points at, chosen by the first caller and then fixed. Once the account is deleted the row becomes a `deleted`
 * tombstone (see `forget`), written before the mapping goes and read before it.
 */

import {
  DEVICE_IDLE_EXPIRY_MS,
  MAX_DEVICES_PER_ACCOUNT,
  parseSessionToken,
  type AccountDevice,
  type AccountSession,
  type DeviceInfo,
  type DeviceList,
} from "./account-protocol.js";
import {
  KEY_VERSION,
  newDataKey,
  newSpaceToken,
  openDataKey,
  openSpaceToken,
  sealDataKey,
  sealSpaceToken,
  toBase64,
  toBase64Url,
  toHex,
  type SealedKey,
} from "./account-crypto.js";
import { deleteAllExcept } from "./storage-fence.js";
import type { KeyValueStorage } from "./env.js";
import { constantTimeEqual, hashProof } from "./room.js";

/** A deletion that has begun is retried by an alarm this long after the last try, so an abandoned one finishes. */
export const DELETE_RETRY_MS = 60 * 60 * 1000;

/** What the Worker needs to remove the rest of a deleting account. */
export interface DeletePlan {
  readonly accountId: string;
  readonly spaceId: string;
  readonly spaceToken: string;
  readonly identities: string[];
}

/** How long a sign-in method's removal is remembered as possibly still landing at Clerk. */
export const REMOVAL_MEMORY_MS = 5 * 60 * 1000;

/** `lastSeen` is rewritten at most this often, so a busy sync writes no row for it. */
export const LAST_SEEN_GRANULARITY_MS = 60 * 60 * 1000;

interface AccountMeta {
  readonly accountId: string;
  readonly spaceId: string;
  readonly identities: string[];
  readonly createdAt: number;
  /** The key version both sealed values were sealed with (it is in the HKDF info). */
  readonly kv: number;
  /** The account's data key, sealed. */
  readonly key: SealedKey;
  /** The account space's bearer token (random), sealed. */
  readonly spaceToken: SealedKey;
  /** Set once deletion has begun; a deleting account answers every route but the delete ones as `deleting` (409). */
  readonly deleting?: true;
}

interface Unlocked {
  readonly dataKey: Uint8Array;
  readonly spaceToken: string;
  readonly meta: AccountMeta;
}

interface DeviceRow {
  readonly id: string;
  readonly hash: string;
  readonly platform: DeviceInfo["platform"];
  readonly name: string;
  readonly createdAt: number;
  readonly lastSeen: number;
}

const toDevice = ({ id, platform, name, createdAt, lastSeen }: DeviceRow): AccountDevice => ({
  id,
  platform,
  name,
  createdAt,
  lastSeen,
});

export class AccountLogic {
  constructor(
    private readonly storage: KeyValueStorage,
    private readonly secret: string,
    /** The secret before a rotation, tried when the current one cannot open an account's sealed values. */
    private readonly previousSecret = "",
  ) {}

  private async devices(): Promise<DeviceRow[]> {
    const rows = await this.storage.list<DeviceRow>({ prefix: "d:" });
    return [...rows.values()].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  }

  /**
   * Rewrites `meta` from what is stored right now. There is no await between the read and the write, so nothing else
   * runs in between (the awaits that let two requests interleave are the crypto ones, which come before this).
   */
  private async updateMeta(change: (stored: AccountMeta) => AccountMeta | null): Promise<AccountMeta | undefined> {
    const stored = await this.storage.get<AccountMeta>("meta");
    if (!stored) return undefined;
    const next = change(stored);
    if (!next) return stored;
    await this.storage.put("meta", next);
    return next;
  }

  /**
   * A deleting account always has its retry alarm. `beginDelete` sets the alarm before the mark, but a crash or a
   * failed write between the two (or an alarm lost some other way) could still leave the mark alone: any route that
   * sees the mark without an alarm sets one, so finishing the deletion never waits on the player coming back.
   */
  private async ensureDeleteAlarm(now: number): Promise<void> {
    if ((await this.storage.getAlarm()) === null) await this.storage.setAlarm(now + DELETE_RETRY_MS);
  }

  /**
   * Opens the account's sealed values with the current secret, else the previous one (a rotation in progress). When
   * the previous secret, or an older key version, was needed, they are re-sealed under the current secret and version
   * (unless another request already re-sealed them). Null when neither secret opens them.
   */
  private async unlock(accountId: string, meta: AccountMeta): Promise<Unlocked | null> {
    const candidates = [this.secret, ...(this.previousSecret ? [this.previousSecret] : [])];
    for (const [index, secret] of candidates.entries()) {
      const dataKey = await openDataKey(secret, accountId, meta.key, meta.kv);
      const spaceToken = await openSpaceToken(secret, accountId, meta.spaceToken, meta.kv);
      if (!dataKey || !spaceToken) continue;
      if (index === 0 && meta.kv === KEY_VERSION) return { dataKey, spaceToken, meta };
      const resealed = {
        kv: KEY_VERSION,
        key: await sealDataKey(this.secret, accountId, dataKey),
        spaceToken: await sealSpaceToken(this.secret, accountId, spaceToken),
      };
      const stored = await this.updateMeta((current) =>
        current.key.ct === meta.key.ct && current.spaceToken.ct === meta.spaceToken.ct
          ? { ...current, ...resealed }
          : null,
      );
      return { dataKey, spaceToken, meta: stored ?? meta };
    }
    return null;
  }

  /**
   * Signs a device in: creates the account on its first call (its space id, data key and space token are made here),
   * links the identity if it is new to the account, and returns a fresh device session. The oldest-seen device is
   * signed out once the account holds MAX_DEVICES_PER_ACCOUNT, and devices idle for DEVICE_IDLE_EXPIRY_MS are dropped.
   */
  async open(
    accountId: string,
    identity: string,
    device: DeviceInfo,
    now: number,
  ): Promise<AccountSession | "deleting" | "deleted" | null> {
    if (await this.storage.get("deleted")) return "deleted";
    let meta = await this.storage.get<AccountMeta>("meta");
    if (meta && meta.accountId === accountId && meta.deleting) {
      await this.ensureDeleteAlarm(now);
      return "deleting";
    }
    if (meta && meta.accountId !== accountId) return null;
    let unlocked: Unlocked | null = null;
    if (!meta) {
      // Seal first (these awaits let a second first sign-in run), then re-read right before writing: the first writer
      // wins, and the loser throws its own values away and signs in to the account the winner made.
      const dataKey = newDataKey();
      const spaceToken = newSpaceToken();
      const created: AccountMeta = {
        accountId,
        spaceId: toHex(crypto.getRandomValues(new Uint8Array(16))),
        identities: [identity],
        createdAt: now,
        kv: KEY_VERSION,
        key: await sealDataKey(this.secret, accountId, dataKey),
        spaceToken: await sealSpaceToken(this.secret, accountId, spaceToken),
      };
      // A deletion may have finished, or begun clearing, during the awaits above.
      if (await this.storage.get("deleted")) return "deleted";
      meta = await this.storage.get<AccountMeta>("meta");
      if (!meta) {
        await this.storage.put("meta", created);
        meta = created;
        unlocked = { dataKey, spaceToken, meta };
      }
    }
    unlocked ??= await this.unlock(accountId, meta);
    if (!unlocked) return null;
    const dataKey = unlocked.dataKey;

    const id = toHex(crypto.getRandomValues(new Uint8Array(8)));
    const secret = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
    const sessionToken = `mca.${accountId}.${id}.${secret}`;
    const row: DeviceRow = {
      id,
      hash: await hashProof(sessionToken),
      platform: device.platform,
      name: device.name,
      createdAt: now,
      lastSeen: now,
    };
    // That was the last crypto await. The crypto above can let a deletion begin (`beginDelete` marks `deleting`) or
    // finish, so re-check both here: from this read to the session write below there are only storage awaits, which
    // a Durable Object's input gate never interleaves with another request, so `beginDelete`'s mark lands either
    // before this check (refused) or after the session is written (and the deletion removes it with the rest). A
    // sign-in mid-deletion therefore never signs a device out, the deleting device included.
    const [tombstone, current] = await Promise.all([
      this.storage.get("deleted"),
      this.storage.get<AccountMeta>("meta"),
    ]);
    if (tombstone || !current) return "deleted";
    if (current.deleting) {
      await this.ensureDeleteAlarm(now);
      return "deleting";
    }
    meta = current;
    if (!meta.identities.includes(identity)) {
      // Linked from what is stored now, so two sign-ins linking different identities both land.
      meta = { ...meta, identities: [...meta.identities, identity] };
      await this.storage.put("meta", meta);
    }
    const all = await this.devices();
    const expired = all.filter((d) => now - d.lastSeen >= DEVICE_IDLE_EXPIRY_MS);
    if (expired.length > 0) await this.storage.delete(expired.map((d) => `d:${d.id}`));
    const existing = all.filter((d) => !expired.includes(d));
    const overflow = existing.length + 1 - MAX_DEVICES_PER_ACCOUNT;
    if (overflow > 0) {
      const oldest = [...existing].sort((a, b) => a.lastSeen - b.lastSeen).slice(0, overflow);
      await this.storage.delete(oldest.map((d) => `d:${d.id}`));
    }
    await this.storage.put(`d:${id}`, row);
    return {
      sessionToken,
      accountId,
      spaceId: meta.spaceId,
      dataKey: toBase64(dataKey),
      devices: (await this.devices()).map(toDevice),
      currentDeviceId: id,
    };
  }

  /**
   * The session's account meta and device row, or null (wrong, unknown, signed-out or idle token). A valid session of
   * a deleting account is "deleting" (not null) unless `allowDeleting`: it is still its owner, who must be told.
   */
  private async authenticate(
    accountId: string,
    token: string,
    now: number,
    allowDeleting = false,
  ): Promise<{ meta: AccountMeta; device: DeviceRow } | "deleting" | null> {
    const parsed = parseSessionToken(token);
    if (!parsed || parsed.accountId !== accountId) return null;
    const hash = await hashProof(token);
    const [tombstone, meta, device] = await Promise.all([
      this.storage.get("deleted"),
      this.storage.get<AccountMeta>("meta"),
      this.storage.get<DeviceRow>(`d:${parsed.deviceId}`),
    ]);
    // A deletion that failed part-way leaves the tombstone beside old rows: only the delete routes (which finish it)
    // still see them.
    if (tombstone && !allowDeleting) return null;
    if (!meta || meta.accountId !== accountId || !device) return null;
    if (!constantTimeEqual(hash, device.hash)) return null;
    // Idle past DEVICE_IDLE_EXPIRY_MS since `lastSeen`: signed out, and the row goes.
    if (now - device.lastSeen >= DEVICE_IDLE_EXPIRY_MS) {
      await this.storage.delete(`d:${device.id}`);
      return null;
    }
    if (meta.deleting) {
      await this.ensureDeleteAlarm(now);
      if (!allowDeleting) return "deleting";
    }
    return { meta, device };
  }

  /** The linked sign-in identities, for the Worker's own use (never sent to a client). */
  async identities(accountId: string, token: string, now: number): Promise<string[] | null | "deleting"> {
    const auth = await this.authenticate(accountId, token, now);
    if (!auth || auth === "deleting") return auth;
    return auth.meta.identities;
  }

  /** Sign-in methods whose removal was sent within `REMOVAL_MEMORY_MS` and not refused (`account-methods.ts`). */
  async pendingRemovals(now: number): Promise<string[]> {
    const rows = (await this.storage.get<Record<string, number>>("removals")) ?? {};
    return Object.keys(rows).filter((id) => rows[id]! > now);
  }

  /** Writes nothing for an account deleted or being deleted meanwhile. */
  async rememberRemoval(methodId: string, now: number): Promise<void> {
    const [tombstone, meta, rows] = await Promise.all([
      this.storage.get("deleted"),
      this.storage.get<AccountMeta>("meta"),
      this.storage.get<Record<string, number>>("removals"),
    ]);
    if (tombstone || !meta || meta.deleting) return;
    const live = Object.entries(rows ?? {}).filter(([, expires]) => expires > now);
    await this.storage.put("removals", { ...Object.fromEntries(live), [methodId]: now + REMOVAL_MEMORY_MS });
  }

  async forgetRemoval(methodId: string): Promise<void> {
    const rows = await this.storage.get<Record<string, number>>("removals");
    if (!rows || !(methodId in rows)) return;
    const { [methodId]: _gone, ...rest } = rows;
    await this.storage.put("removals", rest);
  }

  async list(accountId: string, token: string, now: number): Promise<DeviceList | null | "deleting"> {
    const auth = await this.authenticate(accountId, token, now);
    if (!auth || auth === "deleting") return auth;
    return { devices: (await this.devices()).map(toDevice), currentDeviceId: auth.device.id };
  }

  /** `null` when the session is bad; `"missing"` when the device id is not on the account. */
  async rename(
    accountId: string,
    token: string,
    deviceId: string,
    name: string,
    now: number,
  ): Promise<DeviceList | null | "missing" | "deleting"> {
    const auth = await this.authenticate(accountId, token, now);
    if (!auth || auth === "deleting") return auth;
    const target = await this.storage.get<DeviceRow>(`d:${deviceId}`);
    if (!target) return "missing";
    await this.storage.put(`d:${deviceId}`, { ...target, name });
    return { devices: (await this.devices()).map(toDevice), currentDeviceId: auth.device.id };
  }

  /** Signs a device out (this one or another); its token stops working at once. */
  async revoke(accountId: string, token: string, deviceId: string, now: number): Promise<boolean | null | "deleting"> {
    const auth = await this.authenticate(accountId, token, now);
    if (!auth || auth === "deleting") return auth;
    return (await this.storage.delete(`d:${deviceId}`)) === true;
  }

  /** Signs every device but this one out. */
  async revokeOthers(accountId: string, token: string, now: number): Promise<DeviceList | null | "deleting"> {
    const auth = await this.authenticate(accountId, token, now);
    if (!auth || auth === "deleting") return auth;
    const others = (await this.devices()).filter((d) => d.id !== auth.device.id);
    if (others.length > 0) await this.storage.delete(others.map((d) => `d:${d.id}`));
    return { devices: [toDevice(auth.device)], currentDeviceId: auth.device.id };
  }

  /**
   * The bearer token for the account's sync space, when `token` is a live session and `spaceId` is the account's own
   * space; null otherwise (the caller cannot tell a wrong space from a signed-out session). Touches `lastSeen` at most
   * once an hour.
   */
  async authorizeSpace(
    accountId: string,
    token: string,
    spaceId: string,
    now: number,
  ): Promise<string | null | "deleting"> {
    const auth = await this.authenticate(accountId, token, now);
    if (auth === "deleting") return auth;
    if (!auth || auth.meta.spaceId !== spaceId) return null;
    if (now - auth.device.lastSeen >= LAST_SEEN_GRANULARITY_MS) {
      await this.storage.put(`d:${auth.device.id}`, { ...auth.device, lastSeen: now });
    }
    return (await this.unlock(accountId, auth.meta))?.spaceToken ?? null;
  }

  /**
   * Step one of deleting the account: marks it `deleting` (so no other route works and no device can sync or sign in)
   * and returns what the Worker needs to remove the rest: the space id with its bearer token and the linked identities.
   * Safe to call again after a crash or a failed step: the devices are still there, so the same session authenticates.
   * Null when the session is bad.
   */
  async beginDelete(accountId: string, token: string, now: number): Promise<DeletePlan | null> {
    const auth = await this.authenticate(accountId, token, now, true);
    if (!auth || auth === "deleting") return null;
    const unlocked = await this.unlock(accountId, auth.meta);
    if (!unlocked) return null;
    // If nothing finishes the deletion (a lost answer, a crash, a Clerk outage, the player gone), this alarm does. It
    // is set before the mark, so a crash or failed write between the two leaves at worst an alarm on an account that
    // is not deleting, which `alarm()` ignores (`resumeDelete` is null), never a mark with no alarm.
    await this.storage.setAlarm(now + DELETE_RETRY_MS);
    const marked = await this.updateMeta((current) => (current.deleting ? null : { ...current, deleting: true }));
    const meta = marked ?? unlocked.meta;
    return { accountId, spaceId: meta.spaceId, spaceToken: unlocked.spaceToken, identities: meta.identities };
  }

  /**
   * The same plan without a session, for the two callers that already proved who is asking: a Clerk sign-in that
   * resolved to this account, and the account's own alarm. Null unless deletion has begun (it never starts one).
   */
  async resumeDelete(accountId: string | null): Promise<DeletePlan | null> {
    const meta = await this.storage.get<AccountMeta>("meta");
    if (!meta || (accountId !== null && meta.accountId !== accountId) || !meta.deleting) return null;
    const unlocked = await this.unlock(meta.accountId, meta);
    if (!unlocked) return null;
    return {
      accountId: meta.accountId,
      spaceId: unlocked.meta.spaceId,
      spaceToken: unlocked.spaceToken,
      identities: unlocked.meta.identities,
    };
  }

  /**
   * The last step: removes every row (devices, sealed keys, meta). Only a session of an account that is `deleting`
   * may do it, so it cannot be skipped past `beginDelete`. False when the session is bad or deletion never began
   * (which also is what a second, concurrent delete sees after the first one finished: the caller counts that as done).
   */
  async finishDelete(accountId: string, token: string, now: number): Promise<boolean> {
    const auth = await this.authenticate(accountId, token, now, true);
    if (!auth || auth === "deleting" || !auth.meta.deleting) return false;
    await this.clear();
    return true;
  }

  /** `finishDelete` for `resumeDelete`'s callers: false when the account is not deleting (or already gone). */
  async completeDelete(accountId: string | null): Promise<boolean> {
    const meta = await this.storage.get<AccountMeta>("meta");
    if (!meta || (accountId !== null && meta.accountId !== accountId) || !meta.deleting) return false;
    await this.clear();
    return true;
  }

  /**
   * Leaves only the `deleted` tombstone, so the id can never be signed in to again. The tombstone goes in first: if a
   * later step fails, every reader already refuses the account, and the alarm (still set until the end) or another
   * delete call finishes the job.
   */
  private async clear(): Promise<void> {
    await this.storage.put("deleted", true);
    await deleteAllExcept(this.storage, "deleted");
    await this.storage.deleteAlarm();
  }

  /** Test and diagnostics: the account's meta with the key left sealed. */
  async peek(): Promise<{ identities: string[]; spaceId: string } | null> {
    const meta = await this.storage.get<AccountMeta>("meta");
    return meta ? { identities: meta.identities, spaceId: meta.spaceId } : null;
  }
}

export class AccountDirectoryLogic {
  constructor(private readonly storage: KeyValueStorage) {}

  /**
   * The account this identity points at; the first caller's `candidate` becomes it, and every later call gets the same.
   * `"deleted"` once the identity's account was deleted.
   */
  async resolve(candidate: string): Promise<string | "deleted"> {
    // The tombstone first: a `forget` that failed after writing it may have left the old mapping.
    if (await this.storage.get("deleted")) return "deleted";
    const existing = await this.storage.get<string>("account");
    if (existing) return existing;
    await this.storage.put("account", candidate);
    return candidate;
  }

  /**
   * Replaces the mapping with a `deleted` tombstone, for good. Deletion only gets here once Clerk has confirmed the
   * user is gone (deleted, or 404), and Clerk never reuses a user id, so no real sign-in can come from this identity
   * again; the tombstone stops a Clerk token issued before the deletion from mapping it to a new account. A player who
   * signs up again gets a new Clerk user id and so a new identity. A mapping to another account is left alone.
   */
  async forget(accountId: string): Promise<void> {
    const existing = await this.storage.get<string>("account");
    if (existing && existing !== accountId) return;
    // Tombstone first, then the mapping: there is no moment with neither, and a retry finds the same mapping.
    await this.storage.put("deleted", { accountId });
    await this.storage.delete("account");
  }
}
