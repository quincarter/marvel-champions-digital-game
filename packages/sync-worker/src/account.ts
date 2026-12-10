/**
 * The account logic (GitHub issue #1159), over the plain storage interface so tests back it with a Map.
 *
 * `AccountLogic` is one account (the Durable Object named by its `accountId`). Rows:
 *   `meta`   accountId, the account's sync space id, linked sign-in identities (`clerk:<user id>`), and the data key
 *            sealed under the Worker secret (see account-crypto.ts)
 *   `d:<id>` one device session: the SHA-256 of its token (never the token), platform, name, createdAt, lastSeen
 * `AccountDirectoryLogic` is one sign-in identity (the object named by `clerk:<user id>`): one row, the account id it
 * points at, chosen by the first caller and then fixed.
 */

import {
  MAX_DEVICES_PER_ACCOUNT,
  parseSessionToken,
  type AccountDevice,
  type AccountSession,
  type DeviceInfo,
  type DeviceList,
} from "./account-protocol.js";
import {
  deriveSpaceToken,
  newDataKey,
  openDataKey,
  sealDataKey,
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
  readonly key: SealedKey;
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
  ) {}

  private async devices(): Promise<DeviceRow[]> {
    const rows = await this.storage.list<DeviceRow>({ prefix: "d:" });
    return [...rows.values()].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  }

  /**
   * Signs a device in: creates the account on its first call (its space id and data key are made here), links the
   * identity if it is new to the account, and returns a fresh device session. The oldest-seen device is signed out
   * once the account holds MAX_DEVICES_PER_ACCOUNT.
   */
  async open(accountId: string, identity: string, device: DeviceInfo, now: number): Promise<AccountSession | null> {
    let meta = await this.storage.get<AccountMeta>("meta");
    if (meta && meta.accountId !== accountId) return null;
    const dataKey = meta ? await openDataKey(this.secret, accountId, meta.key) : newDataKey();
    if (!dataKey) return null;
    if (!meta) {
      const created: AccountMeta = {
        accountId,
        spaceId: toHex(crypto.getRandomValues(new Uint8Array(16))),
        identities: [identity],
        createdAt: now,
        key: await sealDataKey(this.secret, accountId, dataKey),
      };
      await this.storage.put("meta", created);
      meta = created;
    } else if (!meta.identities.includes(identity)) {
      meta = { ...meta, identities: [...meta.identities, identity] };
      await this.storage.put("meta", meta);
    }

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
    const existing = await this.devices();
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

  /** The session's account meta and device row, or null (wrong, unknown or signed-out token). Hashes before storage. */
  private async authenticate(
    accountId: string,
    token: string,
  ): Promise<{ meta: AccountMeta; device: DeviceRow } | null> {
    const parsed = parseSessionToken(token);
    if (!parsed || parsed.accountId !== accountId) return null;
    const hash = await hashProof(token);
    const [meta, device] = await Promise.all([
      this.storage.get<AccountMeta>("meta"),
      this.storage.get<DeviceRow>(`d:${parsed.deviceId}`),
    ]);
    if (!meta || meta.accountId !== accountId || !device) return null;
    return constantTimeEqual(hash, device.hash) ? { meta, device } : null;
  }

  async list(accountId: string, token: string): Promise<DeviceList | null> {
    const auth = await this.authenticate(accountId, token);
    if (!auth) return null;
    return { devices: (await this.devices()).map(toDevice), currentDeviceId: auth.device.id };
  }

  /** `null` when the session is bad; `"missing"` when the device id is not on the account. */
  async rename(
    accountId: string,
    token: string,
    deviceId: string,
    name: string,
  ): Promise<DeviceList | null | "missing"> {
    const auth = await this.authenticate(accountId, token);
    if (!auth) return null;
    const target = await this.storage.get<DeviceRow>(`d:${deviceId}`);
    if (!target) return "missing";
    await this.storage.put(`d:${deviceId}`, { ...target, name });
    return { devices: (await this.devices()).map(toDevice), currentDeviceId: auth.device.id };
  }

  /** Signs a device out (this one or another); its token stops working at once. */
  async revoke(accountId: string, token: string, deviceId: string): Promise<boolean | null> {
    const auth = await this.authenticate(accountId, token);
    if (!auth) return null;
    return (await this.storage.delete(`d:${deviceId}`)) === true;
  }

  /**
   * The bearer token for the account's sync space, when `token` is a live session and `spaceId` is the account's own
   * space; null otherwise (the caller cannot tell a wrong space from a signed-out session). Touches `lastSeen` at most
   * once an hour.
   */
  async authorizeSpace(accountId: string, token: string, spaceId: string, now: number): Promise<string | null> {
    const auth = await this.authenticate(accountId, token);
    if (!auth || auth.meta.spaceId !== spaceId) return null;
    if (now - auth.device.lastSeen >= LAST_SEEN_GRANULARITY_MS) {
      await this.storage.put(`d:${auth.device.id}`, { ...auth.device, lastSeen: now });
    }
    return deriveSpaceToken(this.secret, accountId);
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
}
