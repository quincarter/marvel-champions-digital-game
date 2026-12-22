/** One chat line, its words already translated. */
export interface ChatLineModel {
  /** A stable key (the line's index among the newest). */
  readonly id: string;
  readonly who: string;
  readonly text: string;
  readonly mine: boolean;
  /** The server's own words (its welcome message): drawn as a notice, not as somebody's line. */
  readonly server?: true;
}

export interface ChatLinesModel {
  readonly lines: readonly ChatLineModel[];
  /** What it says while nobody has spoken, or when chat is off. */
  readonly empty: string;
  /** Changes when a new line arrived (or the chat was opened): the list scrolls to its newest line. */
  readonly toEnd: number;
  /** The log's accessible name ("Chat"), already translated. */
  readonly label?: string;
  /** The context menu's "Copy" and its sheet's "Cancel", already translated; no menu when `copy` is absent. */
  readonly copy?: string;
  readonly cancel?: string;
  /** The status line after Copy: it worked, or it did not, already translated. */
  readonly copied?: string;
  readonly copyFailed?: string;
}
