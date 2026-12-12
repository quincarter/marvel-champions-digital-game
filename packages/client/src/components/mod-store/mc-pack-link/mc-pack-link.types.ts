import type { PictureFit } from "@mc/ui";

/** One pack a pack's page links to, already translated. */
export interface PackLinkModel {
  readonly id: string;
  /** The group it sits in; a pack can be in both, so the stop is `link:<group>:<id>`. */
  readonly group: "requires" | "includes";
  /** The pack's name; the id itself for a pack the catalog does not list. */
  readonly name: string;
  /** The pack's cover or thumbnail URL (held by a lease while shown); null while it loads or when there is none. */
  readonly src: string | null;
  /** How the cover sits: cropped to fill, or whole. */
  readonly fit: PictureFit;
  /** Names where `src` came from (a pack file key), so a stale URL is asked for again. */
  readonly retry?: string;
  /** The pack's initial, said where the picture would be. */
  readonly letter: string;
}

export interface McPackLinkProps {
  link: PackLinkModel | null;
}
