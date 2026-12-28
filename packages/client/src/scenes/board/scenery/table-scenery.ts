/**
 * A campaign's signature moment on the table (#1682), as the Board sees it. A scenery only reads the game: nothing is
 * dispatched and nothing in it takes a press. Every member is optional; `scenery-for.ts` picks a game's scenery.
 */
import type { GameState, PlayerId } from "@mc/engine";
import type { SessionState } from "../../../store/session-store.js";
import type { HoverCardIdRect } from "../../../view/card-hover.js";
import type { Rect } from "../../../view/layout.js";

/** What drawing over the table needs from the Board. */
export interface SceneryOverView {
  readonly viewport: Rect;
  /** The title bar's log line, null when it is not drawn. */
  readonly slot: Rect | null;
  /** The table's cards, piles and controls as drawn, by focus key. */
  readonly focusRects: ReadonlyMap<string, Rect>;
  /** Every card and control on the table, and the bars. */
  readonly taken: () => readonly Rect[];
  /** False while the table is covered or something else is announcing itself over it. */
  readonly visible: boolean;
  readonly redraw: () => void;
  /** Cards still flying to their place, which nothing counts until they land. */
  readonly airborne?: ReadonlySet<string>;
  /** The seat whose table is drawn. */
  readonly seat: PlayerId | null;
  /** For a scenery that stands on the table: its panels, the ground spoken for beyond `taken`, and how it moves. */
  readonly ground: () => {
    readonly panels: readonly Rect[];
    readonly reserved: readonly Rect[];
    /** How far the table has scrolled, and whether a dock is sliding. */
    readonly scrollY: number;
    readonly sliding: boolean;
    /** The phone tab showing, null where the table has no tabs. */
    readonly tab: string | null;
  };
}

export interface TableScenery {
  /** Call for each new state, with the state before it (null on the first this Board sees). */
  observe?(state: SessionState, before: GameState | null): void;
  /** Call every frame; `covered` is true while the table is busy or out of sight. */
  tick?(deltaMs: number, covered: () => boolean, redraw: () => void): void;
  /** True while an opening has still to play or is playing: the mission card and the first story line wait for it. */
  readonly opening?: boolean;
  /** Drawn first of all on the table, so that everything else is over it. */
  drawUnder?(viewport: Rect, game: GameState | null): void;
  /** Drawn over the table. */
  drawOver?(view: SceneryOverView): void;
  /** Ground taken by what was last drawn over the table: taken for the sceneries drawn after it. */
  readonly keepClear?: Rect | null;
  /** True for a mark that stays on the table: the story line need not keep clear of it, as it does a passing moment. */
  readonly lasting?: boolean;
  /** True while a moment that has started is not drawn, so its clock stands until the table draws again. */
  readonly stalled?: boolean;
  /** Card pictures it drew, for the Board's hover popover. */
  hoverCards?(): ReadonlyMap<string, HoverCardIdRect>;
  /** Headless click-through hook only. */
  debug?(): unknown;
  /** The Board drops this scenery: frees the pictures it made. */
  destroy?(): void;
}
