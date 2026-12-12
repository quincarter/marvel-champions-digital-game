/** One link of the footer row. */
export interface MoreLinkModel {
  readonly id: "discord" | "drive";
  readonly label: string;
}

/** The footer row of the browse view: a caption and the links out where more fan packs are posted. */
export interface MoreLinksModel {
  /** "More fan packs:". */
  readonly caption: string;
  readonly links: readonly MoreLinkModel[];
}

export interface McModMoreLinksProps {
  more: MoreLinksModel | null;
}
