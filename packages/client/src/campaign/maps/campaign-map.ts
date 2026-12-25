/**
 * A campaign's map (#1688): each issue is a place the crew flies to, and what the rulebook lets them do between issues is a
 * place on the way. Data only, one file per campaign; a campaign with no map keeps the Run's plain columns. A map shows and
 * opens what the run already allows and holds no rule.
 */
import type { MessageKey, PluralBase } from "../../i18n/translate.js";

/** A spot on the map, as shares (0 to 1) of its width and height. */
export interface MapPoint {
  readonly x: number;
  readonly y: number;
}

/** Where something is on the wide map and on the tall one (a phone, a tablet held upright). */
export interface MapSpot {
  readonly wide: MapPoint;
  readonly tall: MapPoint;
}

/**
 * The part of a comic page (a square, in the page's pixels) a place's porthole looks at. It is clear as soon as its issue is
 * next, so it may show where that issue is and who is in it, never how it ends.
 */
export interface MapWindow {
  /** `ComicPage.file`, or the Market's artboard name. */
  readonly file: string;
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

/** Something a won issue left in the log that its place remembers. */
export interface MapMemorySpec {
  /** The log field, read from what the issue's Victory instructions wrote. */
  readonly field: string;
  /** Read from what the won issue's setup wrote instead: something it adds to every issue after it, so the last says nothing. */
  readonly from?: "setup";
  /** For a yes-or-no field: the answer it is about. One each player has is counted by player. */
  readonly is?: boolean;
  /** With `is`: only when the log held this answer before the issue, for something lost rather than never had. */
  readonly was?: boolean;
  /** For a field with fixed answers: the one it is about. */
  readonly option?: string;
  /** For recorded card states: only the cards turned to their other face since this field was recorded. */
  readonly turnedSince?: string;
  /** Where the players choose the order: over once this issue has turned to Failed. */
  readonly ends?: "failed";
  /** For a card list: each card once, however often it was recorded. */
  readonly distinct?: boolean;
  /** What it says, by how much was written; `{count}` and `{cards}` (the names) are filled in. */
  readonly say: PluralBase;
}

interface MapPlaceBase {
  readonly name: MessageKey;
  readonly spot: MapSpot;
  readonly window: MapWindow;
  /** The place's own light, once the crew has reached it. */
  readonly glow: string;
}

export interface MapIssueSpec extends MapPlaceBase {
  readonly kind: "issue";
  readonly nodeId: string;
  /** At this issue, in place of the map's own `next` words. */
  readonly next?: MessageKey;
  /** Where the players choose the order: what it costs them once it has failed. */
  readonly failed?: MessageKey;
  /** The crew gets here without what it flies in on the rest of the map: no flame behind them. */
  readonly afoot?: boolean;
}

export interface MapMarketSpec extends MapPlaceBase {
  readonly kind: "market";
  /** The issue this visit comes before: its setup is where the rulebook lets the players shop. */
  readonly before: string;
}

export type MapPlaceSpec = MapIssueSpec | MapMarketSpec;

/** What the map is drawn over (`components/run/mc-run-map/settings/`): each campaign's own ground, route and way to travel. */
export type MapSetting =
  | "space"
  | "hydra-america"
  | "new-york"
  | "five-worlds"
  | "mutant-america"
  | "underground"
  | "broken-time"
  | "case-board"
  | "on-air"
  | "hand-fortress"
  | "radar-city";

/** The words a map says its own way. */
export interface MapWords {
  /** A place not reached yet. */
  readonly sealed: MessageKey;
  /** At the issue that is next. */
  readonly next: MessageKey;
  /** At a sealed place, in place of "win the issues before this one". */
  readonly sealedBody?: MessageKey;
  /** The button back to where the run is. */
  readonly back: MessageKey;
}

export interface CampaignMap {
  readonly setting: MapSetting;
  readonly words: MapWords;
  /** Where the crew flies in from. */
  readonly start: MapSpot;
  /** In the order the run reaches them. */
  readonly places: readonly MapPlaceSpec[];
  readonly memories: readonly MapMemorySpec[];
  /** Where each issue's villain is only settled on the way: the log field that names them (by issue), and their names. */
  readonly villains?: {
    readonly field: (nodeId: string) => string;
    readonly names: Readonly<Record<string, MessageKey>>;
  };
}
