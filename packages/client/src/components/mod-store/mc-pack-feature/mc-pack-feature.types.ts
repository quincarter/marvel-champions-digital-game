import type { PackTileModel } from "../mc-pack-tile/mc-pack-tile.types.js";

/** The box set the store features above its grid: a pack tile's words, plus the banner's own. */
export interface PackFeatureModel extends PackTileModel {
  /** The tag over the name ("Featured box set"). */
  readonly eyebrow: string;
  /** What one install brings ("9 packs in one install"). */
  readonly contents: string;
}

export interface McPackFeatureProps {
  feature: PackFeatureModel | null;
}
