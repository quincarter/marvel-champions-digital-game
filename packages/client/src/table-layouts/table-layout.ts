/**
 * What a table layout is (issue #659): where the zones sit at each screen size, and what is drawn behind them. Nothing
 * else. Everything a player does (cards, choices, animations, focus, the villain phase) is the shared table's, which
 * asks what a layout can do (`BoardLayout.tabbed`) and never which one it is.
 */

import type Phaser from "phaser";
import type { ArtSource } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import type { LayoutOptionValues } from "../settings.js";
import type {
  BoardLayout,
  FormFactor,
  LayoutOptions,
  PhoneTab,
  PromptRect,
  Rect,
  TableSides,
  ZoneName,
  Zones,
} from "../view/layout.js";

/** What every table places, its cards loose or in panels. */
interface PlacedTable {
  /**
   * Every zone but the open log's, which the shared table places (`board-layout.ts`). `myPiles` left out keeps the
   * player's deck and discard beside the hand, and `villain` left out keeps the active villain among the enemies.
   */
  readonly zones: Omit<Zones, "log" | "myPiles" | "villain"> & Partial<Pick<Zones, "myPiles" | "villain">>;
  readonly tableWindow: Rect;
  readonly contentHeight: number;
  readonly compactPlayerRow?: boolean;
  /** `BoardLayout.pictureTiles`. */
  readonly pictureTiles?: boolean;
  /** `BoardLayout.sides`, `.schemesAcross`, `.basics` and `.prompt`: left out, each is drawn as ever. */
  readonly sides?: TableSides;
  /** `BoardLayout.questionKeepClear`. */
  readonly questionKeepClear?: Rect;
  /** `BoardLayout.talk`. */
  readonly talk?: Rect;
  /** `BoardLayout.warnings`. */
  readonly warnings?: Rect;
  readonly schemesAcross?: boolean;
  /**
   * The Card size the table's own cards are laid for, where the layout did not make room for the one set: only the hand's
   * grow there.
   */
  readonly tableScale?: number;
  /** `BoardLayout.teamStacked`. */
  readonly teamStacked?: boolean;
  readonly basics?: Rect;
  readonly prompt?: PromptRect;
  /** `BoardLayout.playSheet`: left out, the sheet covers your identity, play area and piles. */
  readonly playSheet?: Rect;
  /** `BoardLayout.opened`. */
  readonly opened?: BoardLayout["opened"];
  /** `BoardLayout.minions`. */
  readonly minions?: BoardLayout["minions"];
}

/** A small table's loose cards before `withSmallGroups` (`./small-groups.ts`) gives them their groups. */
export type UngroupedZones = PlacedTable;

/**
 * The zones at rest, the window they scroll in, and how tall they are together (`BoardLayout` says more of each). Cards
 * that lie loose always come with their groups: it is the only way a crowded table of them is drawn.
 */
export type PlacedZones = PlacedTable &
  (
    | { readonly looseCards: true; readonly cardGroups: NonNullable<BoardLayout["cardGroups"]> }
    | { readonly looseCards?: false; readonly cardGroups?: never }
  );

/** What a layout is asked for. An open log or mission card is not its business, so `activeTab` never says `"log"`. */
export type PlaceOptions = Omit<LayoutOptions, "activeTab"> & { readonly activeTab?: Exclude<PhoneTab, "log"> };

export interface PlaceInput {
  readonly formFactor: FormFactor;
  /** The whole screen. The title bar always spans it. */
  readonly viewport: Rect;
  /** What the guide rail and the docked villain phase leave of it: every zone but the title bar goes in here. */
  readonly area: Rect;
  readonly options: PlaceOptions;
  /** What the player set on this layout (`Settings.layoutOptions`), as stored: read it with fallbacks. */
  readonly stored?: LayoutOptionValues;
}

/** One character whose side of the table a layout's ground may show. */
export interface TableCharacter {
  readonly cardId: string;
  /** The scan of the face in play. */
  readonly scan: ArtSource | null;
  /**
   * The scenario whose villain picture is this character's: null for a hero, and for a villain the scenario's picture
   * may not be of (several villains, a chosen one, a team game).
   */
  readonly scenarioId: string | null;
}

/** Who is at the table being drawn. */
export interface TableCast {
  /** The hero of the seat the table is shown from. */
  readonly hero: TableCharacter | null;
  /** The active villain. */
  readonly villain: TableCharacter | null;
  /** Reduced motion: whatever the ground brings in late simply appears. */
  readonly still: boolean;
}

export interface TableLayout {
  /**
   * Where every zone sits. Placing the `tabs` zone is what makes the zones share the screen, one tab at a time
   * (`BoardLayout.tabbed`). `tableWindow` is the room the table has between what is pinned above and below it: banners
   * start at its top, an open log covers it on a small screen, and stands at its right edge on a wider one.
   */
  place(input: PlaceInput): PlacedZones;
  /**
   * Draws the part of the layout's own mat or scenery that lies in `area`, over the felt and under every card. Asked
   * for the whole screen, and on a table that scrolls again for the bands above and below it, which cover what scrolled
   * under them. The title bar, the tabs, the hand and the action bar are painted solid over it. Left out: bare felt.
   */
  drawGround?(scene: Phaser.Scene, layout: BoardLayout, area: Rect, cast?: TableCast): void;
  /**
   * Where the villain phase docks on a screen this size: `beside` the table on its right (`LayoutOptions.villainDock`),
   * or along its `foot`, under the hand and the action bar. Null, or left out: where it does by itself, over
   * the villain's half of a table that has your side below it (`view/villain-dock.ts`). `short` is a table too low for
   * a panel beside it (`isShortTable`), where the foot takes one low row.
   */
  villainPhase?(formFactor: FormFactor, short: boolean): "beside" | "foot" | null;
  /**
   * The width under which this layout takes another shape. A villain phase docked beside the table, which widens to ask
   * something, stops there, so the table never changes shape partway through a phase. Left out: the usual 600.
   */
  readonly narrowest?: number;
  /**
   * How the table comes in when a player switches to this layout: called once the old table has faded, with the new one
   * just drawn on `scene`. It puts what it moves at the start straight away, plays it, and returns what ends it at once
   * with everything in place (a redraw, a press or another pick partway). It is over within 1.5 seconds. Never called with
   * reduced motion. Left out: the table is simply there. `parts` is what was just drawn, zone by zone, for a way in that
   * moves them apart.
   */
  enter?(scene: Phaser.Scene, layout: BoardLayout, parts: TableParts): TableEntrance;
  /**
   * How a teammate's table opens, once it is drawn in place of yours; ended and timed as `enter` is. Never called with
   * reduced motion. Left out: it is simply there.
   */
  opensPeek?(table: PeekedTable): TableEntrance;
  /**
   * With `setTable`, a game is set up on this layout's own table (where it also lays loose cards) and not on the setup
   * screen. `prepare` brings in whatever the ground needs first, so `drawGround` then draws it at once.
   */
  prepare?(): Promise<void>;
  /**
   * How the ground arrives as a game is set up: `ground` is what `drawGround` just drew on `scene`, under where the
   * cards will lie. Asked again after every redraw, and posed by the time passed since the setting began. May take 3
   * seconds. Left out: setup keeps its own screen.
   */
  setTable?(scene: Phaser.Scene, layout: BoardLayout, ground: readonly Phaser.GameObjects.GameObject[]): TableSetting;
  /**
   * The table has stopped using this layout: free what its ground holds (textures, workers, timers). What it drew may
   * still be on screen until the redraw.
   */
  leave?(): void;
}

/** A teammate's table just drawn, and `picture`: what was shown before it, to lay over it or leave hidden. */
export interface PeekedTable {
  readonly scene: Phaser.Scene;
  readonly layout: BoardLayout;
  readonly parts: TableParts;
  readonly picture: HTMLCanvasElement;
}

/**
 * What ends a way in at once (`TableLayout.enter`). Presses are its own until `durationMs` has passed; left out, the
 * 1.5 seconds a way in may take.
 */
export type TableEntrance = (() => void) & { readonly durationMs?: number };

/** A layout's ground on its way in (`TableLayout.setTable`). */
export interface TableSetting {
  /** How long it takes; 0 where the ground is simply there. */
  readonly durationMs: number;
  /** Shows the ground as it is `elapsedMs` into its way in. At `durationMs` and after, all of it, in place. */
  pose(elapsedMs: number): void;
}

/**
 * The pieces a table is drawn in: its zones, the villain where he has a side of his own, and the `marks` laid over them
 * all (target rings, the focus ring, the first player token).
 */
export type TablePart = Exclude<ZoneName, "chrome" | "tabs" | "log"> | "villain" | "basics" | "marks";
/** The objects each piece was drawn with. A piece this table does not show is not in it. */
export type TableParts = ReadonlyMap<TablePart, readonly Phaser.GameObjects.GameObject[]>;

/** A layout's own words, in every language the app has: they live with the layout, so they leave with it too. */
export type LayoutWords = Readonly<Record<CardLanguage, string>>;

/** One flat shape of a layout's small picture (`LAYOUT_PICTURE`), as an SVG path. */
export interface LayoutShape {
  readonly d: string;
  readonly fill: "ink" | "paper" | "parchment" | "caution" | "red";
}

/** The size a layout's small picture is drawn at: the shapes' own coordinates. */
export const LAYOUT_PICTURE = { width: 120, height: 76 } as const;

/**
 * What draws a layout's own options on Table view and in Settings: a custom element the layout defines, which reads and
 * writes what it shows itself. It raises `LAYOUT_OPTIONS_CHANGE` when its controls are not the ones they were and when
 * it asks for the focus on one of them (`LayoutOptionsChange`), and keeps its own controls' presses to itself.
 */
export interface LayoutOptionsElement extends HTMLElement {
  language: CardLanguage;
  /** Before the `data-stop` key of each of its controls: the screen's way of telling its stops apart. */
  stopPrefix: string;
}

/** Bubbles and composed: a screen showing a layout's options reads its focus stops afresh. */
export const LAYOUT_OPTIONS_CHANGE = "mc-layout-options-change";

export interface LayoutOptionsChange {
  /** A stop the focus should move to once the screen has read the stops again. */
  readonly focus?: string;
}

/** What says what a layout is like, to a player choosing one. Kept in the layout's folder (`intro.ts`). */
export interface TableLayoutIntro {
  /** What players call it. */
  readonly name: LayoutWords;
  /** A sentence about the table: the same words wherever the layouts are offered. */
  readonly about: LayoutWords;
  /**
   * One sample game on this table, baked from the real one (`scripts/bake-table-previews.mjs`): their URLs. Left out:
   * the "Choose your table" step shows the miniature.
   */
  readonly pictures?: { readonly wide: string; readonly tall: string };
}

/**
 * One line of the list of layouts (`table-layouts/index.ts`). Whatever else a layout is known by, such as its name in
 * each language for the setting that picks one, belongs here too and not in `i18n/`, so removing it leaves nothing.
 */
export interface TableLayoutEntry extends TableLayoutIntro {
  /** What a saved choice holds. Also the name of the layout's folder. */
  readonly id: string;
  /** The table in miniature, for its tile in the picker. */
  readonly picture: readonly LayoutShape[];
  /** Brings the layout's code in, so a player who never picks it never downloads it. */
  load(): Promise<TableLayout>;
  /** It lays the engaged minions as the player picks (`BoardLayout.minions`): the Minions setting is offered. */
  readonly minionLayouts?: boolean;
  /**
   * It asks "Which form?" in a yellow box (`BoardLayout.prompt`, or `targetFoot` where it has the foot): the Forms
   * setting is offered.
   */
  readonly formPickers?: boolean;
  /** It draws the villain's labels where the player picks (`Settings.villainLabels`): that setting is offered. */
  readonly villainLabels?: boolean;
  /** On a wide screen it has whole cards or a tablet's larger pictures (`isShortTable`): Table density changes it. */
  readonly densities?: boolean;
  /** Its villain phase recap is offered as a list too (`Settings.villainRecapView`). */
  readonly recapViews?: boolean;
  /** A hero or an ally is dragged onto its target here (`BoardLayout.looseCards`): Settings names the tables that do. */
  readonly dragsToTarget?: boolean;
  /** Words Settings' search finds this layout's row by (its options' names, every language): searched, never drawn. */
  readonly searchWords?: readonly string[];
  /**
   * Brings in what draws the layout's own options and returns what makes one. Left out: it has none. Only asked for on
   * a screen that shows them.
   */
  loadOptions?(): Promise<() => LayoutOptionsElement>;
}
