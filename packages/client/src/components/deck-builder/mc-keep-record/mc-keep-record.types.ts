/** "Keep the record of <deck>" (#1827): offered on a copy whose parent has games. */
export interface KeepRecordModel {
  /** "Keep the record of Web Warriors (7 games)". */
  readonly label: string;
  /** How many cards the copy changed. */
  readonly detail: string;
  readonly keep: boolean;
}
