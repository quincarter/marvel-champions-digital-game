import type { MapSetting } from "../../../../campaign/maps/campaign-map.js";
import { hydraAmerica } from "./hydra-america.js";
import { newYork } from "./new-york.js";
import { SceneryStyles, type MapSettingArt } from "./setting.js";
import { space } from "./space.js";

export const MAP_SETTINGS: Readonly<Record<MapSetting, MapSettingArt>> = {
  space,
  "hydra-america": hydraAmerica,
  "new-york": newYork,
};

export const MapSettingStyles = [...Object.values(MAP_SETTINGS).map((art) => art.styles), SceneryStyles];
