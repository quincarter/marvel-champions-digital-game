import type { MapSetting } from "../../../../campaign/maps/campaign-map.js";
import { hydraAmerica } from "./hydra-america.js";
import { newYork } from "./new-york.js";
import type { MapScenery } from "./setting.js";
import { space } from "./space.js";

export const SCENERY: Readonly<Record<MapSetting, MapScenery>> = {
  space,
  "hydra-america": hydraAmerica,
  "new-york": newYork,
};
