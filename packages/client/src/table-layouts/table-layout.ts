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
   * Where every zone sits. Placing the `tabs` zone is what makes the zones share the screen, one tab at a time
   * (`BoardLayout.tabbed`). While `options.activeTab` is `"log"` on a small screen, the open log or mission card stands
   * in the table's place, tabs or no tabs: the `log` zone is that place, and every zone it covers is null, so nothing
   * under it is drawn or takes a press.
   */
  place(input: PlaceInput): PlacedZones;
  /**
   * Draws the part of the layout's own mat or scenery that lies in `area`, over the felt and under every card. Asked for
   * the whole screen, and on a table that scrolls again for the bands the title bar and the hand stand on, which cover
   * what scrolled under them. Left out: the bare felt.
   */
  drawGround?(scene: Phaser.Scene, layout: BoardLayout, area: Rect): void;
}

/**
 * One line of the list of layouts (`table-layouts/index.ts`). Whatever else a layout is known by, such as its name in
 * each language for the setting that picks one, belongs here too and not in `i18n/`, so removing it leaves nothing.
 */
export interface TableLayoutEntry {
  /** What a saved choice holds. Also the name of the layout's folder. */
  readonly id: string;
  /** Brings the layout's code in, so a player who never picks it never downloads it. */
  load(): Promise<TableLayout>;
}
