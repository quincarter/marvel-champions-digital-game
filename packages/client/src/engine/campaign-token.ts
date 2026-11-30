/**
 * The local-only write token a stored campaign carries (`CampaignRecord.revision` and `writeId`), and the rules around it.
 *
 * Every write to the `mc-campaigns` store, by whatever path (the service's storage, a cloud sync apply, a save-file import),
 * stamps the row with `revision` (the previous one plus one) and a fresh `writeId` (a random id, unique across devices). A
 * conditional write or a compensation compares BOTH (`sameToken`): a revision alone is not an identity, because two devices can
 * independently produce different records at the same revision. A row stored before tokens existed has neither: it reads as
 * revision 0 with no `writeId`, and a compare against it passes only for exactly that (revision 0, no `writeId`), never against a
 * row that has a `writeId`.
 *
 * The token is local to this device's storage boundary: it is stripped from what sync and exports carry (`withoutLocalToken`),
 * so it is in no sync hash and a record from another device never brings its own token in.
 */

export interface CampaignToken {
  readonly revision: number;
  readonly writeId?: string;
}

/** The two fields that make up the token, for a row that may carry them. */
type Tokened = { readonly revision?: number; readonly writeId?: string };

export const CAMPAIGN_DATABASE = "mc-campaigns";
export const CAMPAIGN_STORE = "campaigns";

/** The token a stored row carries now (revision 0 and no id for a row stored before tokens existed, or no row). */
export function tokenOf(row: Tokened | null | undefined): CampaignToken {
  return { revision: row?.revision ?? 0, ...(row?.writeId !== undefined ? { writeId: row.writeId } : {}) };
}

/** Whether two tokens name the same write: the same revision AND the same id (both absent counts as the same). */
export const sameToken = (a: CampaignToken, b: CampaignToken): boolean =>
  a.revision === b.revision && a.writeId === b.writeId;

/** A fresh write id, unique across devices. */
export function newWriteId(): string {
  return globalThis.crypto.randomUUID();
}

/** `row` as sync and exports carry it: without this device's token. */
export function withoutLocalToken<T extends object>(row: T): Omit<T, "revision" | "writeId"> {
  const { revision: _revision, writeId: _writeId, ...rest } = row as T & Tokened;
  return rest as Omit<T, "revision" | "writeId">;
}

/**
 * `row` stamped as a new write over `previous` (the row being replaced, or null): its own token, if any, is dropped, then the
 * revision advances from `previous` and a fresh id is set. Used by every path that replaces a campaign row.
 */
export function stampedWrite<T extends object>(row: T, previous: Tokened | null | undefined): T & Required<Tokened> {
  return { ...withoutLocalToken(row), revision: (previous?.revision ?? 0) + 1, writeId: newWriteId() } as T &
    Required<Tokened>;
}

/** Whether a store of a database is the campaign rows. */
export const isCampaignRows = (database: string, store: string): boolean =>
  database === CAMPAIGN_DATABASE && store === CAMPAIGN_STORE;
