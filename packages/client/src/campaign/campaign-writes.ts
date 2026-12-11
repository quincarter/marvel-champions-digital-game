/**
 * An observable over the campaign storage, so a device that hosts a campaign room can send the run to the room after
 * every write without each writer knowing about rooms (docs/online-campaigns.md §4.2). This module imports nothing from
 * `platform/` or the room code: single player and offline play never load online code, they only run an empty listener
 * list.
 */
import type { CampaignRecord, CampaignStorage, PutOutcome } from "../engine/campaign-storage.js";
import type { CampaignToken } from "../engine/campaign-token.js";

type Listener = (record: CampaignRecord) => void;
const listeners = new Set<Listener>();

/** Calls `listener` with the run as stored after each successful write; returns the unsubscribe. */
export function onCampaignWritten(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function told(record: CampaignRecord): void {
  for (const listener of [...listeners]) {
    try {
      listener(record);
    } catch {
      // A listener never fails the write that told it.
    }
  }
}

/** Wraps a storage: every write that lands (`create`, `put`, an `ok` `putIfRevision`) is reported, nothing else changes. */
export class ObservedCampaignStorage implements CampaignStorage {
  readonly #inner: CampaignStorage;

  constructor(inner: CampaignStorage) {
    this.#inner = inner;
  }

  async create(record: CampaignRecord): Promise<CampaignRecord> {
    const stored = await this.#inner.create(record);
    told(stored);
    return stored;
  }

  async put(record: CampaignRecord): Promise<CampaignRecord> {
    const stored = await this.#inner.put(record);
    told(stored);
    return stored;
  }

  async putIfRevision(record: CampaignRecord, expected: CampaignToken): Promise<PutOutcome> {
    const outcome = await this.#inner.putIfRevision(record, expected);
    if (outcome.status === "ok") told(outcome.record);
    return outcome;
  }

  load(id: string): Promise<CampaignRecord | null> {
    return this.#inner.load(id);
  }

  list(): ReturnType<CampaignStorage["list"]> {
    return this.#inner.list();
  }

  storeCopy(...args: Parameters<CampaignStorage["storeCopy"]>): ReturnType<CampaignStorage["storeCopy"]> {
    // A copy is read-only on this device: it is never reported as a write of the run a room hosts.
    return this.#inner.storeCopy(...args);
  }

  replaceCopy(...args: Parameters<CampaignStorage["replaceCopy"]>): ReturnType<CampaignStorage["replaceCopy"]> {
    // A copy is read-only on this device: replacing one is never reported as a write of the run a room hosts.
    return this.#inner.replaceCopy(...args);
  }

  replaceRun(...args: Parameters<CampaignStorage["replaceRun"]>): ReturnType<CampaignStorage["replaceRun"]> {
    // The room's version arrives as a run this device did not write: it is never reported as a host write (`told`), so no
    // `campaign-copy` goes out from here for it.
    return this.#inner.replaceRun(...args);
  }

  async promoteCopy(...args: Parameters<CampaignStorage["promoteCopy"]>): ReturnType<CampaignStorage["promoteCopy"]> {
    const outcome = await this.#inner.promoteCopy(...args);
    if (outcome.status === "ok") told(outcome.record);
    return outcome;
  }

  deleteCopy(id: string): Promise<boolean> {
    return this.#inner.deleteCopy(id);
  }

  async setStatus(...args: Parameters<CampaignStorage["setStatus"]>): Promise<void> {
    await this.#inner.setStatus(...args);
    // Only a hosting device listens; nobody else pays for the extra read, and a failed read never fails the write.
    if (listeners.size === 0) return;
    try {
      const record = await this.#inner.load(args[0]);
      if (record) told(record);
    } catch {
      // The status is stored; the room's copy is sent with the next write.
    }
  }
}
