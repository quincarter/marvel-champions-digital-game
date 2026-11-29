/** The properties of `mc-search-bar`. The field raises `mc-search`, `mc-submit` and `mc-search-focus` itself (composed). */
export interface McSearchBarProps {
  /** The text the screen has taken. */
  value: string;
  placeholder: string;
  /** What the field says while empty and focused (a Steam pad), or none. */
  focusPlaceholder: string;
  /** The clear button accessible name. */
  clearLabel: string;
  /** The longest text in characters (80). */
  maxLength: number;
  /** The typing pause in ms (140). */
  debounce: number;
  /** Escape empties a filled field before it leaves an empty one. */
  escapeClears: boolean;
  /** Enter does not take the caret out (a field that submits, like an import link). */
  keepFocus: boolean;
  /** The field focus stop key (`data-stop`). */
  searchStop: string;
  /** The clear button's focus stop key (`data-stop`), present while the field has text. */
  clearStop: string;
  /** The row wraps (a wide screen has room for everything on one line, a narrow one does not). */
  wrap: boolean;
  /** The field is out of the row (its toggle is shut) but the other controls stay. */
  hideSearch: boolean;
}
