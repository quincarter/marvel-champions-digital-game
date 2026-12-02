/**
 * What a campaign screen's own code needs of the page it draws, now that each campaign screen is a routed Lit page
 * (`views/campaign/mc-campaign-route`): the same small contract the scene-side `CampaignHost` (`campaign-host.ts`) gave
 * it, so a screen's model, events, loads and navigation moved from its scene class into its screen module unchanged.
 *
 * - `draw()` asks for a redraw (the route's store says it changed); `after(fn)` runs `fn` once the page has settled.
 * - `signal` is the visit's lifetime: it aborts when the page goes or a hand-over to another screen is accepted.
 * - `load(key, run)` is visit-scoped and latest-wins; `navigate(go)` leaves in a way that can be refused (the screen is
 *   given back when `go` answers false, throws or rejects).
 * - `route` moves the page's focus, `stops` are the page's stops as last read, `own(fn)` runs `fn` when the visit ends.
 */
import type Phaser from "phaser";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import type { FocusRouteOptions, FocusStop } from "../../focus-route.js";
import type { BriefingHints } from "../briefing/hints.js";
import type { LoadOutcome, VisitScope } from "./campaign-host.js";

export type { LoadOutcome, VisitScope };

export interface CampaignScreenHost<K extends keyof HTMLElementTagNameMap> {
  /** The visit is open and the scene behind it is up. */
  readonly alive: boolean;
  /** A hand-over to another screen is under way: the page takes no input and draws nothing new. */
  readonly leaving: boolean;
  /** This visit's lifetime: aborted when the page goes or a hand-over is accepted. Check it after every await. */
  readonly signal: AbortSignal;
  /** The visit's picture holds (the route brackets each draw with `begin` and `end`). */
  readonly leases: PictureLeases;
  /** The page element the screen's model is set on. */
  readonly element: HTMLElementTagNameMap[K];
  /** The page's stops as last read, by key. */
  readonly stops: ReadonlyMap<string, FocusStop>;
  /** The page's focus: move it to a stop (null drops the ring), and the stop that has it. */
  readonly route: { focusKey(key: string | null): void; readonly focused: string | null };
  /** The page's size, as the campaign screens lay themselves out. */
  readonly frame: CampaignFrame;
  /** The control that has the page's focus, or null. */
  focusedElement(): Element | null;
  /** The visit's scope, for a flow that outlives callbacks. */
  scope(): VisitScope;
  load<T>(key: string, run: (signal: AbortSignal) => Promise<T>): Promise<LoadOutcome<T>>;
  /** Runs `cleanup` when the visit ends. */
  own(cleanup: () => void): void;
  /** Draws the page again (nothing while leaving, ended or not ready). */
  draw(): void;
  /** Once the page has settled (any draw asked for first included), runs `fn` while the visit is open and not leaving. */
  after(fn: () => void): Promise<boolean>;
  /** Hands over to another screen; false (and the page given back) when the transition is refused. */
  navigate(go: () => boolean | void | Promise<boolean | void>): Promise<boolean>;
  /** A hand-over that cannot be refused: the page is leaving and the visit's signal aborts. */
  leave(): void;
}

/** The focus rules a campaign screen states: the subset of the old scene route's options these screens use. */
export type CampaignFocusOptions = Pick<
  FocusRouteOptions,
  | "blocked"
  | "onCancel"
  | "onPage"
  | "onHomeEnd"
  | "onFocusChange"
  | "onScroll"
  | "onTab"
  | "onToggle"
  | "onPause"
  | "onView"
  | "onExpand"
  | "primary"
  | "onInspect"
>;

/** What a campaign screen gives its route: how to paint the page and how its focus behaves. */
export interface CampaignScreenView<K extends keyof HTMLElementTagNameMap> {
  /** Whether there is anything to draw yet (the screen's state is loaded); nothing is painted before it. */
  ready?(): boolean;
  /** Sets the page's model from the screen's state, at the page's size. */
  paint(page: HTMLElementTagNameMap[K], leases: PictureLeases, frame: CampaignFrame): void;
  /** The page's focus rules (B, paging, the primary button). */
  focus(): CampaignFocusOptions;
  /** Which stops the focus walks and in what order, from the page's keys in page order (default: all of them). */
  arrange?(keys: readonly string[]): readonly string[];
  /** The event a section raises when its own state changed its controls: the stops are read again. */
  readonly renderedEvent?: string;
  /** Whether the card hover popover must stay out of the way (a modal chooser over the page). */
  hoverBlocked?(): boolean;
}

/** What a campaign route hands its screen as the visit starts. */
export interface CampaignRouteStart<K extends keyof HTMLElementTagNameMap, D> {
  /** The scene identity behind the page: the hand-over helpers (`requestScreenAsync`) still leave through it. */
  readonly scene: Phaser.Scene;
  readonly data: D;
  readonly host: CampaignScreenHost<K>;
  /** The visit's screen host: launching (Inspect), stopping its own overlays and which scenes are up. */
  readonly screen: ScreenHost;
  /** The key and pad glyphs the campaign buttons carry; a change of device draws the page again. */
  readonly hints: BriefingHints;
}
