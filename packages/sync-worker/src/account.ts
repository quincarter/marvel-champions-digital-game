/**
 * The account logic (GitHub issue #1159), over the plain storage interface so tests back it with a Map.
 *
 * `AccountLogic` is one account (the Durable Object named by its `accountId`). Rows:
 *   `meta`   accountId, the account's sync space id, linked sign-in identities (`clerk:<user id>`), the key version
 *            `kv`, and the data key and the space's bearer token (random) sealed under the Worker secret
 *            (see account-crypto.ts)
 *   `d:<id>` one device session: the SHA-256 of its token (never the token), platform, name, createdAt, lastSeen
 *            `deleting` is set when the owner asks to delete the account (see `beginDelete`): from then on only the
 *            delete route authenticates, and `finishDelete` clears the whole object
 * `AccountDirectoryLogic` is one sign-in identity (the object named by `clerk:<user id>`): one row, the account id it
 * points at, chosen by the first caller and then fixed.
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
import type { KeyValueStorage } from "./env.js";
import { constantTimeEqual, hashProof } from "./room.js";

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
  /** Set once deletion has begun; a deleting account answers every route but the delete ones as signed out. */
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
  async open(accountId: string, identity: string, device: DeviceInfo, now: number): Promise<AccountSession | null> {
    let meta = await this.storage.get<AccountMeta>("meta");
    if (meta && (meta.accountId !== accountId || meta.deleting)) return null;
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
      meta = await this.storage.get<AccountMeta>("meta");
      if (!meta) {
        await this.storage.put("meta", created);
        meta = created;
        unlocked = { dataKey, spaceToken, meta };
      }
    }
    unlocked ??= await this.unlock(accountId, meta);
    if (!unlocked) return null;
    meta = unlocked.meta;
    if (!meta.identities.includes(identity)) {
      // Re-read at the write, so two sign-ins linking different identities both land.
      meta =
        (await this.updateMeta((current) =>
          current.identities.includes(identity) ? null : { ...current, identities: [...current.identities, identity] },
        )) ?? meta;
    }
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

  /** The session's account meta and device row, or null (wrong, unknown, signed-out or idle token). */
  private async authenticate(
    accountId: string,
    token: string,
    now: number,
    allowDeleting = false,
  ): Promise<{ meta: AccountMeta; device: DeviceRow } | null> {
    const parsed = parseSessionToken(token);
    if (!parsed || parsed.accountId !== accountId) return null;
    const hash = await hashProof(token);
    const [meta, device] = await Promise.all([
      this.storage.get<AccountMeta>("meta"),
      this.storage.get<DeviceRow>(`d:${parsed.deviceId}`),
    ]);
    if (!meta || meta.accountId !== accountId || !device) return null;
    if (meta.deleting && !allowDeleting) return null;
    if (!constantTimeEqual(hash, device.hash)) return null;
    // Idle past DEVICE_IDLE_EXPIRY_MS since `lastSeen`: signed out, and the row goes.
    if (now - device.lastSeen >= DEVICE_IDLE_EXPIRY_MS) {
      await this.storage.delete(`d:${device.id}`);
      return null;
    }
    return { meta, device };
  }

  async list(accountId: string, token: string, now: number): Promise<DeviceList | null> {
    const auth = await this.authenticate(accountId, token, now);
    if (!auth) return null;
    return { devices: (await this.devices()).map(toDevice), currentDeviceId: auth.device.id };
  }

  /** `null` when the session is bad; `"missing"` when the device id is not on the account. */
  async rename(
    accountId: string,
    token: string,
    deviceId: string,
    name: string,
    now: number,
  ): Promise<DeviceList | null | "missing"> {
    const auth = await this.authenticate(accountId, token, now);
    if (!auth) return null;
    const target = await this.storage.get<DeviceRow>(`d:${deviceId}`);
    if (!target) return "missing";
    await this.storage.put(`d:${deviceId}`, { ...target, name });
    return { devices: (await this.devices()).map(toDevice), currentDeviceId: auth.device.id };
  }

  /** Signs a device out (this one or another); its token stops working at once. */
  async revoke(accountId: string, token: string, deviceId: string, now: number): Promise<boolean | null> {
    const auth = await this.authenticate(accountId, token, now);
    if (!auth) return null;
    return (await this.storage.delete(`d:${deviceId}`)) === true;
  }

  /** Signs every device but this one out. */
  async revokeOthers(accountId: string, token: string, now: number): Promise<DeviceList | null> {
    const auth = await this.authenticate(accountId, token, now);
    if (!auth) return null;
    const others = (await this.devices()).filter((d) => d.id !== auth.device.id);
    if (others.length > 0) await this.storage.delete(others.map((d) => `d:${d.id}`));
    return { devices: [toDevice(auth.device)], currentDeviceId: auth.device.id };
  }

  /**
   * The bearer token for the account's sync space, when `token` is a live session and `spaceId` is the account's own
   * space; null otherwise (the caller cannot tell a wrong space from a signed-out session). Touches `lastSeen` at most
   * once an hour.
   */
  async authorizeSpace(accountId: string, token: string, spaceId: string, now: number): Promise<string | null> {
    const auth = await this.authenticate(accountId, token, now);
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
  async beginDelete(
    accountId: string,
    token: string,
    now: number,
  ): Promise<{ spaceId: string; spaceToken: string; identities: string[] } | null> {
    const auth = await this.authenticate(accountId, token, now, true);
    if (!auth) return null;
    const unlocked = await this.unlock(accountId, auth.meta);
    if (!unlocked) return null;
    const marked = await this.updateMeta((current) => (current.deleting ? null : { ...current, deleting: true }));
    const meta = marked ?? unlocked.meta;
    return { spaceId: meta.spaceId, spaceToken: unlocked.spaceToken, identities: meta.identities };
  }

  /**
   * The last step: removes every row (devices, sealed keys, meta). Only a session of an account that is `deleting`
   * may do it, so it cannot be skipped past `beginDelete`. False when the session is bad or deletion never began.
   */
  async finishDelete(accountId: string, token: string, now: number): Promise<boolean> {
    const auth = await this.authenticate(accountId, token, now, true);
    if (!auth?.meta.deleting) return false;
    await this.storage.deleteAll();
    await this.storage.deleteAlarm();
    return true;
  }

  /** Test and diagnostics: the account's meta with the key left sealed. */
  async peek(): Promise<{ identities: string[]; spaceId: string } | null> {
    const meta = await this.storage.get<AccountMeta>("meta");
    return meta ? { identities: meta.identities, spaceId: meta.spaceId } : null;
  }
}

export class AccountDirectoryLogic {
  constructor(private readonly storage: KeyValueStorage) {}

  /** The account this identity points at; the first caller's `candidate` becomes it, and every later call gets the same. */
  async resolve(candidate: string): Promise<string> {
    const existing = await this.storage.get<string>("account");
    if (existing) return existing;
    await this.storage.put("account", candidate);
    return candidate;
  }

  /** Drops the mapping if it still points at `accountId` (a mapping made since for another account stays). */
  async forget(accountId: string): Promise<void> {
    if ((await this.storage.get<string>("account")) === accountId) await this.storage.delete("account");
  }
}
