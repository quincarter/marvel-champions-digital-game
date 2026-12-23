/**
 * "Move to another account" (issue #1159): two people whose saves were mixed in one account split them. These are the
 * types the page draws from; `account-move.ts` is the service.
 *
 * The player, signed in to account A (the "source"), picks games, campaigns and decks (`start`). They are copied into a
 * device-only "parcel" that sync, export, import and "replace" all leave alone. The player signs out and signs in to
 * account B (the "target"), where this device's saves are replaced by B's (after one confirmation), and `deliver` adds
 * the parcel to B and reads B back to prove it arrived. That replace happens only when every save here is proven to be
 * in A by a sign-out A accepted; otherwise the sign-in changes nothing and uploads nothing. Back on A, `removeMoved` removes the moved games, never by itself.
 *
 * **Campaigns and decks are copied: they stay in A.** Only games are ever removed from A. A campaign brings its own
 * games (and those are removed from A like any moved game, except one whose result the campaign's log does not hold
 * yet). A keeps the unlocks, champion points and achievements of the games removed. Removing a game in progress records
 * it as neither played nor lost. Online campaign copies are never offered.
 */
import type { SaveMeta } from "../engine/game-storage.js";

export type MoveKind = "game" | "campaign" | "deck";

/** The ids the player picked. A campaign's games come with it and need not be listed. */
export interface MoveSelection {
  readonly games: readonly string[];
  readonly campaigns: readonly string[];
  readonly decks: readonly string[];
}

/**
 * A saved game, finished or in progress. `save` is its whole summary row, the one Past games reads, so the page can
 * use the same names, filters and rows (`pastGameRowsOf`, `removalMatchesOf`, `removalPlatformOf`, `removalDeviceOf`).
 */
export interface MovableGame {
  readonly kind: "game";
  readonly id: string;
  readonly save: SaveMeta;
}

export interface MovableCampaign {
  readonly kind: "campaign";
  readonly id: string;
  /** The box's campaign id ("trors"). */
  readonly campaignId: string;
  readonly name: string;
  readonly status: string;
  readonly createdAt: number;
  readonly updatedAt: number;
  /** The games that come with it. */
  readonly gameIds: readonly string[];
}

export interface MovableDeck {
  readonly kind: "deck";
  readonly id: string;
  readonly name: string;
  readonly identityCardId: string;
  readonly updatedAt: number;
}

export type MovableItem = MovableGame | MovableCampaign | MovableDeck;

/**
 * `waiting`: not yet proven in B (`deliver` can be run again, also once others are proven). `delivered`: read back from B. `conflict`: B already holds a different save under
 * this id, which is left as it is, so this one stays in A.
 */
export type ItemDelivery = "waiting" | "delivered" | "conflict";

export interface ParcelItemState {
  readonly kind: MoveKind;
  readonly id: string;
  /** For a game that came with a picked campaign: that campaign's id. */
  readonly broughtBy: string | null;
  readonly delivery: ItemDelivery;
  /** A campaign mission still being played: removed from A, its campaign there deals it again. */
  readonly unfinishedMission?: true;
}

/**
 * Why a moved game stayed in A. `changed`: changed on A since the parcel was made. `not-delivered`: B already held
 * something else under its id. `not-proven`: reading B back never showed it. `unfolded-campaign`: its result is not in its campaign's log yet, and A keeps the
 * campaign. `game-open`: it is being played.
 */
export type KeptReason = "changed" | "not-delivered" | "not-proven" | "unfolded-campaign" | "game-open";

export interface RemovalReport {
  /** Games no longer in A (removed now, or already gone). */
  readonly removed: readonly string[];
  /** Games that stayed in A, and why. */
  readonly kept: readonly { readonly id: string; readonly reason: KeptReason }[];
  /** Campaigns and decks moved: copied to B, and still in A. */
  readonly copied: { readonly campaigns: number; readonly decks: number };
}

/** Whose account this device is signed in to, as the parcel sees it. `target` includes a B not yet bound. */
export type MoveHere = "source" | "target" | "other" | "signed-out";

/**
 * The parcel as it is now, read from the device, so it is the same after a restart.
 *  - `none`: no parcel.
 *  - `waiting`: made, not yet all proven in B. Sign out, sign in to B, `deliver`.
 *  - `delivered`: in B (at least one item; an item still `waiting` could not be confirmed and stays in A). Back on A, `removeMoved` or `keepBoth`.
 *  - `finished`: the removal ran; `report` says what happened until `cancel` dismisses it.
 */
export type MoveState =
  | { readonly phase: "none" }
  | {
      readonly phase: "waiting" | "delivered";
      readonly madeAt: number;
      readonly here: MoveHere;
      /** A first `deliver` has bound the parcel to one account. */
      readonly bound: boolean;
      /** When the other account was read back and showed them. */
      readonly confirmedAt?: number;
      /** Items not proven in the other account and not on this device as set aside: the parcel may be their last copy. */
      readonly onlyInParcel?: number;
      /** The account they came from was deleted here. */
      readonly sourceDeleted?: true;
      /** A removal ran and kept the parcel: what it removed and what stayed. */
      readonly report?: RemovalReport;
      /** Moved games "Remove" would take now; only with `here: "source"` once delivered. */
      readonly removable?: number;
      readonly items: readonly ParcelItemState[];
    }
  | { readonly phase: "finished"; readonly report: RemovalReport };

export type MoveFailure =
  /** No account is signed in (a recovery code is not an account). */
  | "not-signed-in"
  | "offline"
  /** The sync did not finish everything (a game waiting on the player, another device uploading, a newer build's save). */
  | "sync-incomplete"
  | "sync-failed"
  /** The account's cloud space is full. */
  | "space-full"
  /** This device's storage refused a read or write (a full disk). */
  | "storage"
  /** Another tab holds the saves. */
  | "busy"
  | "no-locks"
  /** `start`: there is already a parcel. */
  | "parcel-exists"
  | "no-parcel"
  | "nothing-selected"
  /** `start`: something picked is no longer here. */
  | "gone"
  /** `start`: something on this device, picked or not, is not in the account's cloud copy (too big to upload, say). */
  | "not-synced"
  /** `deliver`: this is the account the saves came from. */
  | "source-account"
  /** `deliver`: the parcel is bound to another account. `removeMoved`: this is not the account they came from. */
  | "wrong-account"
  | "not-delivered"
  /** `deliver`: sent, but reading B back did not show all of it. Try again. */
  | "not-proven";

/** A save that is not in the account's cloud copy. `name` for a campaign or deck; a game's is the page's to make. */
export interface UnsyncedSave {
  readonly kind: MoveKind | "other";
  readonly id: string;
  readonly name?: string;
}

export type MoveResult<T = object> =
  | ({ readonly ok: true } & T)
  | { readonly ok: false; readonly reason: MoveFailure; readonly unsynced?: UnsyncedSave };

/** What the page calls (`accountMoveService()`, `account-move-wiring.ts`). Every method is safe to call again. */
export interface AccountMoveController {
  state(): Promise<MoveState>;
  /** What can be moved: finished and unfinished games, campaigns and decks. Newest first within each kind. */
  movableItems(): Promise<readonly MovableItem[]>;
  /** Syncs A, then writes the parcel in one step. */
  start(selection: MoveSelection): Promise<MoveResult>;
  /**
   * Signed in to B: adds the parcel by id, syncs, reads B back. The first call binds the parcel to that account.
   * `conflicts`: items B already held something else under.
   */
  deliver(): Promise<MoveResult<{ readonly conflicts: number }>>;
  /** Signed back in to A, after a delivery: removes the moved games. */
  removeMoved(): Promise<MoveResult<{ readonly report: RemovalReport }>>;
  /** After a delivery: keep the games in both accounts, and drop the parcel. */
  keepBoth(): Promise<MoveResult>;
  /** Drops the parcel (or a finished report). Changes no save anywhere. */
  cancel(): Promise<MoveResult>;
}
