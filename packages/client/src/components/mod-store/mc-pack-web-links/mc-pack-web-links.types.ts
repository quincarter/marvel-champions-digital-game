/** One link of a pack's page: a button that opens an address outside the game. */
export interface PackWebLinkModel {
  /** The press's stop key (`weblink:<index>`). */
  readonly key: string;
  /** What the button says, already translated and with the page's language marked when it has one. */
  readonly label: string;
  /** The `https` address the scene opens. */
  readonly url: string;
}

/** The creator's links for a pack's page: a heading ("Links") and a button each. */
export interface PackWebLinksModel {
  readonly heading: string;
  readonly links: readonly PackWebLinkModel[];
}

export interface McPackWebLinksProps {
  links: PackWebLinksModel | null;
}
