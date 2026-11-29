import type { PictureSource } from "../../shared/picture.types.js";
import type { SegmentBarPart } from "../mc-segment-bar/mc-segment-bar.types.js";

/**
 * Which tile it is: `count` a boxed count ("Events 14"), `small` a caption, a Bangers headline and a line,
 * `figures` a caption over labelled figures, `split` a caption over a stacked bar, `record` the ink headline with a
 * track, `portrait` a picture with its words.
 */
export type StatTileVariant = "count" | "small" | "figures" | "split" | "record" | "portrait";

/** How a `portrait` tile sits: `hero` is the headline (a banner, standing tall on a wide Overview), `stack` a picture over the words. */
export type StatTileLayout = "hero" | "stack";

/** One labelled figure of a `figures` tile. */
export interface StatTileFigure {
  readonly label: string;
  readonly value: string;
}

/** The properties of `mc-stat-tile`; which ones a tile reads depends on its `variant`. */
export interface McStatTileProps {
  variant: StatTileVariant;
  /** `count`: the words in the box, already translated ("Events 14"). */
  text: string;
  /** The caption (every variant but `count`). */
  label: string;
  /** `small`: the headline in Bangers ("Spider-Man"-sized: a word or two). */
  value: string;
  /** The line under the rest (`small`, `split`, `record`, `portrait`). */
  detail: string;
  /** `figures`: the labelled figures, label at the left and value at the right. */
  lines: readonly StatTileFigure[];
  /** `split`: the bar parts, each with its own words and colour. */
  parts: readonly SegmentBarPart[];
  /** `split`: the whole bar's accessible name, already translated; empty: the parts' own words and counts. */
  summary: string;
  /** `record`: "12-5". */
  record: string;
  /** `record`: "71% win rate", at the caption's right. */
  rate: string;
  /** `record`: 0 to 1, wins over results, the track fill. */
  fraction: number;
  /** `portrait`: the hero or villain name. */
  name: string;
  /** `portrait`: an extra line under the detail. */
  extra: string;
  /** `portrait`: the picture, leased by the scene. */
  picture: PictureSource | null;
  layout: StatTileLayout;
  /** The ink ground with paper words (`record` is always ink). */
  dark: boolean;
  /** The tile focus stop key (`tile:record`), set on the host as `data-stop`. */
  stop: string;
}
