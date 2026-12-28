/** The properties of `mc-link-row`, besides the press ones (`data-stop`, `action`, `holdAction`) every pressable control takes. */
export interface McLinkRowProps {
  /** The row's title, already translated. */
  readonly heading: string;
  /** The line under it, or an empty string. */
  readonly detail: string;
  /** The ground: a card (default), an ink row on a dark panel, or a flat search-result line. */
  readonly tone: "card" | "ink" | "flat";
  /** A row of a paper page (Settings), as the other rows' `page`, whatever the tone. */
  readonly page: boolean;
  /** Its heading alone in a short, centred cell. */
  readonly compact: boolean;
  /** The recommended row: a heavy yellow outline. */
  readonly emphasis: boolean;
}
