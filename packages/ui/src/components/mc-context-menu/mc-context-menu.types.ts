/** One entry of a context menu, its words already translated. */
export interface ContextMenuItem {
  readonly key: string;
  readonly label: string;
  /** Dimmed; focus and presses skip it. */
  readonly disabled?: boolean;
}

/** What `mc-context-menu` draws: the press's client coordinates and the entries. `null` closes the menu. */
export interface ContextMenuModel {
  readonly x: number;
  readonly y: number;
  readonly items: readonly ContextMenuItem[];
  /** The menu's accessible name, already translated. */
  readonly label?: string;
  /** A bottom sheet across the viewport over a scrim (touch, phone-narrow): x and y are ignored. */
  readonly sheet?: boolean;
  /** The sheet's Cancel row, already translated; it fires `outside`. */
  readonly cancel?: string;
}
