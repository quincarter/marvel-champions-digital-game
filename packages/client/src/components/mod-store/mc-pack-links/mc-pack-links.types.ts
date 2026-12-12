import type { PackLinkModel } from "../mc-pack-link/mc-pack-link.types.js";

/** One labelled group of linked packs ("Requires", "Includes"). */
export interface PackLinkGroupModel {
  readonly label: string;
  /** A pack the catalog lists is `openable`: it is a tile that opens its page; any other is its id, as words. */
  readonly links: readonly (PackLinkModel & { readonly openable: boolean })[];
}

/** The packs a pack's page links to: only groups that have a pack. */
export interface PackLinksModel {
  readonly groups: readonly PackLinkGroupModel[];
}

export interface McPackLinksProps {
  links: PackLinksModel | null;
}
