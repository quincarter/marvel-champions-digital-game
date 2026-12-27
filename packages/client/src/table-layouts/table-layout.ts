/**
 * What a table layout is (issue #659): where the zones sit at each screen size, and what is drawn behind them. Nothing
 * else. Everything a player does (cards, choices, animations, focus, the villain phase) is the shared table's, which
 * asks what a layout can do (`BoardLayout.tabbed`) and never which one it is.
 */

import type Phaser from "phaser";
import type { CardLanguage } from "../art/card-language.js";
import type { BoardLayout, FormFactor, LayoutOptions, Rect, ZoneName } from "../view/layout.js";

export type Zones = Record<ZoneName, Rect | null>;

/** The zones at rest, the window they scroll in, and how tall they are together (`BoardLayout` says more of each). */
export interface PlacedZones {
  readonly zones: Zones;
  readonly tableWindow: Rect;
  readonly contentHeight: number;
  readonly compactPlayerRow?: boolean;
}

export interface PlaceInput {
  readonly formFactor: FormFactor;
  /** The whole screen. The title bar always spans it. */
  readonly viewport: Rect;
  /** What the guide rail and the docked villain phase leave of it: every zone but the title bar goes in here. */
  readonly area: Rect;
  readonly options: LayoutOptions;
}

export interface TableLayout {
  /** Whether the zones share the screen behind the tab rail at this size, one tab at a time. */
  tabbed(formFactor: FormFactor): boolean;
  /**
   * Where every zone sits. The title bar, the hand and the action bar are always placed. While `options.activeTab` is
   * `"log"` on a small screen, the open log or mission card stands in the table's place, tabs or no tabs: the `log` zone
   * is that place, and every zone it covers is null, so nothing under it is drawn or takes a press.
   */
  place(input: PlaceInput): PlacedZones;
  /** Draws the layout's own mat or scenery over the table's felt and under every card. Left out: the bare felt. */
  drawGround?(scene: Phaser.Scene, layout: BoardLayout): void;
  /**
   * How the table comes in when a player switches to this layout: called once the old table has faded, with the new one
   * just drawn on `scene`. It puts what it moves at the start straight away, plays it, and returns what ends it at once
   * with everything in place (a redraw, or another pick partway). Never called with reduced motion. Left out: the table
   * is simply there.
   */
  enter?(scene: Phaser.Scene, layout: BoardLayout): () => void;
}

/** A layout's own words, in every language the app has: they live with the layout, so they leave with it too. */
export type LayoutWords = Readonly<Record<CardLanguage, string>>;

/** One flat shape of a layout's small picture (`LAYOUT_PICTURE`), as an SVG path. */
export interface LayoutShape {
  readonly d: string;
  readonly fill: "ink" | "paper" | "parchment" | "caution" | "red";
}

/** The size a layout's small picture is drawn at: the shapes' own coordinates. */
export const LAYOUT_PICTURE = { width: 120, height: 76 } as const;

/** One line of the list of layouts (`table-layouts/index.ts`). */
export interface TableLayoutEntry {
  /** What a saved choice holds. Also the name of the layout's folder. */
  readonly id: string;
  /** What players call it, and one short line about it, as the layout picker shows them. */
  readonly name: LayoutWords;
  readonly about: LayoutWords;
  /** The table in miniature, for its tile in the picker. */
  readonly picture: readonly LayoutShape[];
  /** Brings the layout's code in, so a player who never picks it never downloads it. */
  load(): Promise<TableLayout>;
}
