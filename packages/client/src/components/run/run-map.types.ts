import type { HintGlyph, PictureSource } from "@mc/ui";
import type { MapSetting, MapSpot } from "../../campaign/maps/campaign-map.js";
import type { RunPageCrop } from "../../view/campaign-run-model.js";

/** How a place on the campaign map stands, each with its own mark and word as well as its own look. */
export type MapPlaceLook =
  | "won"
  | "lost"
  | "next"
  | "sealed"
  | "open"
  | "passed"
  | "later"
  | "shut"
  | "unknown"
  | "failed";

export interface MapPlaceModel {
  /** What a press says (`{ type: "place", placeId }`). */
  readonly id: string;
  readonly kind: "issue" | "market";
  readonly look: MapPlaceLook;
  readonly spot: MapSpot;
  /** The crew came here without what they fly in elsewhere. */
  readonly afoot?: boolean;
  /** The place's own light (a CSS colour). */
  readonly glow: string;
  /** What the porthole looks into; a sealed place has only its few big pixels, or nothing while they bake. */
  readonly art:
    | { readonly kind: "page"; readonly src: string; readonly crop: RunPageCrop }
    | { readonly kind: "pixels"; readonly src: string | null };
  /** The issue's number, shown before its name; null for a market, or an issue still to be chosen. */
  readonly number: number | null;
  readonly name: string;
  /** The state in a word or two, under the name. */
  readonly line: string;
  /** What a screen reader says for the whole place. */
  readonly label: string;
}

export interface MapCrewFace {
  readonly name: string;
  readonly picture: PictureSource | null;
}

export interface RunMapModel {
  readonly label: string;
  readonly setting: MapSetting;
  readonly start: MapSpot;
  readonly places: readonly MapPlaceModel[];
  /** The players choose the order, so no route is drawn past the crew. */
  readonly anyOrder?: boolean;
  /** The index of the place the crew is at: -1 while they stand where they start. */
  readonly here: number;
  readonly hereLabel: string;
  readonly selected: string;
  readonly crew: readonly MapCrewFace[];
  /** Back from a place's own page: that place is in view and nothing flies in again. */
  readonly returning: boolean;
  readonly reducedMotion: boolean;
}

export type MapActionType = "market" | "briefing" | "finale" | "read" | "open" | "place";

export interface MapActionModel {
  readonly type: MapActionType;
  /** The issue `read` and `open` are about, or the place `place` selects; empty for the rest. */
  readonly target: string;
  /** Its focus stop. */
  readonly stop: string;
  readonly label: string;
  readonly glyph: HintGlyph | null;
  readonly primary: boolean;
}

export interface MapCardModel {
  readonly cardId: string;
  readonly name: string;
  /** The hero it was bought for. */
  readonly hero: string;
  readonly picture: PictureSource;
}

/** The plate under the map: what the selected place is, what it remembers and what can be done there. */
export interface RunPlateModel {
  readonly glow: string;
  readonly kicker: string;
  readonly title: string;
  readonly lines: readonly string[];
  readonly cards: readonly MapCardModel[];
  readonly actions: readonly MapActionModel[];
}
