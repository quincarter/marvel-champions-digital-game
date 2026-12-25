import type { SVGTemplateResult } from "lit";
import type { MapLayout } from "../../../../view/campaign-map-layout.js";
import type { MapPlaceModel } from "../../run-map.types.js";

/**
 * What a campaign's map is drawn over: the picture under its route, inside an SVG the size of the stage. Its colours, its
 * route and the crew's way of travelling are its styles, under `:host([setting="…"])`.
 */
export type MapScenery = (layout: MapLayout, places: readonly MapPlaceModel[]) => SVGTemplateResult;
