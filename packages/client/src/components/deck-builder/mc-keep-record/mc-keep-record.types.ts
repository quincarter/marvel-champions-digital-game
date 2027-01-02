/** "Keep the record" (#1827): offered on a copy whose parent has games. */
export interface KeepRecordModel {
  /** "Keep the record (7 games)". */
  readonly label: string;
  /** What the copy changed, and the deck it came from: "2 cards changed from Web Warriors". */
  readonly detail: string;
  readonly keep: boolean;
}
