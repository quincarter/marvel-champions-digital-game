/**
 * What a table layout is (issue #659): where the zones sit at each screen size, and what is drawn behind them. Nothing
 * else. Everything a player does (cards, choices, animations, focus, the villain phase) is the shared table's, which
 * asks what a layout can do (`BoardLayout.tabbed`) and never which one it is.
 */

import type Phaser from "phaser";
import type { BoardLayout, FormFactor, LayoutOptions, Rect, Zones } from "../view/layout.js";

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
  /**
   * How much height the tab rail takes under the title bar at this size: 0 without tabs, or with the rail down a side.
   * For the banners over the table, which know the screen's size and not the layout drawn on it.
   */
  tabRailHeight(formFactor: FormFactor): number;
  /**
   * Where every zone sits. Placing the `tabs` zone is what makes the zones share the screen, one tab at a time
   * (`BoardLayout.tabbed`). While `options.activeTab` is `"log"` on a small screen, the open log or mission card stands
   * in the table's place, tabs or no tabs: the `log` zone is that place, and every zone it covers is null, so nothing
   * under it is drawn or takes a press.
   */
  place(input: PlaceInput): PlacedZones;
  /** Draws the layout's own mat or scenery over the table's felt and under every card. Left out: the bare felt. */
  drawGround?(scene: Phaser.Scene, layout: BoardLayout): void;
}

/** One line of the list of layouts (`table-layouts/index.ts`). */
export interface TableLayoutEntry {
  /** What a saved choice holds. Also the name of the layout's folder. */
  readonly id: string;
  /** Brings the layout's code in, so a player who never picks it never downloads it. */
  load(): Promise<TableLayout>;
}
