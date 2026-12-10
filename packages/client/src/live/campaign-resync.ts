/**
 * Catches the room up with the host's saved run (docs/online-campaigns.md §4.2). A write reaches the room through the copy
 * sender, but a host that reloads between saving and publishing has nothing queued, and the room keeps the older copy (and
 * lobby summary) for good. So whenever this device is the connected host of a room bound to a run (first seen, after a
 * reconnect, after a reload that rejoins as host), it waits for the room's welcome to bring its kept copy, loads the saved
 * run and compares revisions: a room with no copy of the run, or a lower revision, gets the copy published; either way the
 * lobby summary is reconciled against the saved run. An equal revision is not sent again (the room would ignore it and the
 * sender would wait for an echo that never comes). No DOM, no platform imports: the effects are injected.
 */
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { campaignRevOf } from "./campaign-room.js";

/** How long the room has, after the host connects, to send its kept copy before the host compares against it. */
export const RESYNC_SETTLE_MS = 1500;

export interface ResyncRoom {
  readonly role: string;
  readonly connection: string;
  readonly roomId: string | null;
  /** The run the room's settings name (null: none). */
  readonly boundRunId: string | null;
  /** The copy the room keeps, as it told this host. */
  readonly copy: { readonly runId: string; readonly rev: number } | null;
}

export interface CopyResyncDeps {
  readonly room: () => ResyncRoom;
  readonly load: (runId: string) => Promise<CampaignRecord | null>;
  /** The newest run this device has published for the room: a load that resolves older than it is stale. */
  readonly newest: () => CampaignRecord | null;
  /** The saved run is newer than the room's copy (or the room has none): publish it through the sender. */
  readonly publish: (record: CampaignRecord) => void;
  /** The saved run is as new as the room's copy: only the lobby summary is checked against it. */
  readonly adopt: (record: CampaignRecord) => void;
  readonly after: (ms: number, run: () => void) => () => void;
}

export function createCopyResync(deps: CopyResyncDeps): { observe(): void } {
  let key: string | null = null;
  let cancel: (() => void) | null = null;

  const keyOf = (room: ResyncRoom): string | null =>
    room.role === "host" && room.connection === "connected" && room.roomId !== null && room.boundRunId !== null
      ? `${room.roomId}:${room.boundRunId}`
      : null;

  // Checks may overlap (a drop and a return inside one load): that is safe, because the sender keeps one record per run,
  // replaces it by revision and ignores a stale push.
  async function check(mine: string): Promise<void> {
    const before = deps.room();
    if (keyOf(before) !== mine) return;
    const record = await deps.load(before.boundRunId as string).catch(() => null);
    // The room changed (a drop, another run, another room) while the run loaded: that change has its own check.
    const room = deps.room();
    if (!record || keyOf(room) !== mine || record.id !== room.boundRunId) return;
    // A write (a fold) can publish a newer revision while this load was pending: the loaded one is then stale.
    const newest = deps.newest();
    if (newest && newest.id === record.id && (newest.revision ?? 0) > (record.revision ?? 0)) return;
    const kept = room.copy !== null && room.copy.runId === record.id ? room.copy.rev : null;
    if (kept === null || kept < campaignRevOf(record)) deps.publish(record);
    else deps.adopt(record);
  }

  return {
    /** Call on every room state: a new connected-host binding starts a check after the settle wait. */
    observe() {
      const next = keyOf(deps.room());
      if (next === key) return;
      cancel?.();
      cancel = null;
      key = next;
      if (next !== null) {
        cancel = deps.after(RESYNC_SETTLE_MS, () => {
          cancel = null;
          void check(next);
        });
      }
    },
  };
}
