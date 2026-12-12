/** One link of a pack's page: a button that opens an address outside the game. */
export interface PackWebLinkModel {
  /** The press's stop key (`weblink:<address>`), which no other link of the pack has. */
  readonly key: string;
  /** What the button says, already translated and with the page's language marked when it has one. */
  readonly label: string;
  /** The host the address goes to (punycode form), shown beside the label and in its accessible name. */
  readonly host: string;
  /** The `https` address the scene opens. */
  readonly url: string;
}

/** The creator's links for a pack's page: a heading ("Links") and a button each. */
export interface PackWebLinksModel {
  readonly heading: string;
  readonly links: readonly PackWebLinkModel[];
  /** Said when the desktop app would not open a link (its host is not on the opener's list): the address to copy. */
  readonly refused?: string;
}

export interface McPackWebLinksProps {
  links: PackWebLinksModel | null;
}
