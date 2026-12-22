export interface AdminNavItem {
  readonly key: string;
  /** Already translated. */
  readonly label: string;
  readonly href: string;
  /** Left off the bar, where More leads to it instead. */
  readonly inMore?: boolean;
}
