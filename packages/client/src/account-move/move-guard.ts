/**
 * What the sync service needs to know about a move in progress (issue #1159): when a sign-in to the parcel's other
 * account may replace this device's saves with that account's, and what is known to be in the account being left.
 *
 * The one proof is the note taken at a deliberate sign-out whose session the server had just accepted. Anything else
 * that ends a session (a 401, a space that is not found, a deletion, a sign-out made offline) drops it, so a later
 * sign-in can only refuse. Nothing is ever deleted without that proof, and nothing is left behind to be uploaded into
 * the other account: the answer is to replace everything or to change nothing.
 */
import { SEAT_BEACON_KEY } from "../live/seat-beacon.js";
import { keysToReplace } from "../sync/join-preview.js";
import type { LogicalRecord, SyncStateStore } from "../sync/sync-types.js";
import type { ParcelStore } from "./parcel-store.js";

/** This device as a sign-in finds it. */
export interface MoveDevice {
  readonly records: readonly LogicalRecord[];
  readonly openGameId: string | null;
  /** The mods installed here (`modsNotedHere`): a replace removes none. */
  readonly ownMods: ReadonlySet<string>;
  /** Whether a recovery code, not an account, is what this device syncs with. */
  readonly linkedByCode: boolean;
}

export interface MoveGuard {
  /**
   * Signing in to `space` on a device last synced with `last` (another space). Null: no move concerns this pair, so
   * the ordinary sign-in. "replace": every save here is proven to be in `last`, so the account's stand in for them.
   * "refuse": something would stay, or be deleted without proof, so nothing may be signed in.
   */
  replacing(last: string, space: string, device: MoveDevice): Promise<"replace" | "refuse" | null>;
  /** A deliberate sign-out of `space`, accepted by the server: notes what is proven to be there. */
  left(space: string): Promise<void>;
  /** Nothing is proven any more: a session ended some other way, or an account is linked again. */
  forget(): Promise<void>;
  /**
   * The account of `space` is about to be deleted here. A parcel delivered (or bound) to it is waiting and unbound
   * again. Throws when that can't be written, and the deletion must not go ahead.
   */
  deleting(space: string): Promise<void>;
  /**
   * The account of `space` is deleted. True while a parcel is pending: the device still remembers that account, so an
   * empty one signed in to next is asked about rather than filled.
   */
  deleted(space: string): Promise<boolean>;
}

export function moveGuard(parcels: ParcelStore, state: SyncStateStore): MoveGuard {
  return {
    async replacing(last, space, device) {
      const parcel = await parcels.parcel();
      if (!parcel || parcel.phase === "finished") return null;
      const source = parcel.source.spaceId;
      const toSource = space === source;
      const fromSource = last === source && (parcel.target === null || parcel.target.spaceId === space);
      if (!toSource && !fromSource) return null;
      // Nothing can be proven of a deleted account, nor can the player sign back in to it: the ordinary question.
      if (parcel.gone?.includes(last)) return null;
      if (device.linkedByCode || device.openGameId !== null) return "refuse";
      const note = await parcels.note();
      const proven = new Map(note?.spaceId === last ? note.hashes : []);
      const doomed = new Set(keysToReplace(device.records, null, device.ownMods));
      // Where the player's online seat is (#886) is no save, and is written by playing alone.
      doomed.delete(`ls:${SEAT_BEACON_KEY}`);
      const unproven = device.records.some(({ key, hash }) => doomed.has(key) && proven.get(key) !== hash);
      return unproven ? "refuse" : "replace";
    },
    async left(space) {
      await parcels.putNote(null);
      const parcel = await parcels.parcel();
      if (!parcel || parcel.phase === "finished" || (await state.meta()).spaceId !== space) return;
      const hashes = [...(await state.entries()).values()]
        .filter((entry) => !entry.deleted && !entry.kept && !entry.against)
        .map((entry) => [entry.key, entry.hash] as const);
      await parcels.putNote({ spaceId: space, hashes });
    },
    forget: () => parcels.putNote(null),
    async deleting(space) {
      await parcels.putNote(null);
      const parcel = await parcels.parcel();
      if (!parcel || parcel.phase === "finished" || parcel.target?.spaceId !== space) return;
      const items = parcel.items.map((item) => ({ ...item, delivery: "waiting" as const }));
      const { confirmedAt: _confirmedAt, ...rest } = parcel;
      await parcels.putParcel({ ...rest, phase: "waiting", target: null, items });
    },
    async deleted(space) {
      const parcel = await parcels.parcel();
      if (!parcel || parcel.phase === "finished") return false;
      await parcels.putParcel({ ...parcel, gone: [...(parcel.gone ?? []), space] });
      return true;
    },
  };
}
