import type { MapSetting } from "../../../../campaign/maps/campaign-map.js";
import { brokenTime } from "./broken-time.js";
import { caseBoard } from "./case-board.js";
import { fiveWorlds } from "./five-worlds.js";
import { handFortress } from "./hand-fortress.js";
import { hydraAmerica } from "./hydra-america.js";
import { mutantAmerica } from "./mutant-america.js";
import { newYork } from "./new-york.js";
import { onAir } from "./on-air.js";
import { radarCity } from "./radar-city.js";
import { SceneryStyles, type MapSettingArt } from "./setting.js";
import { space } from "./space.js";
import { underground } from "./underground.js";

export const MAP_SETTINGS: Readonly<Record<MapSetting, MapSettingArt>> = {
  space,
  "hydra-america": hydraAmerica,
  "new-york": newYork,
  "five-worlds": fiveWorlds,
  "mutant-america": mutantAmerica,
  underground,
  "broken-time": brokenTime,
  "case-board": caseBoard,
  "on-air": onAir,
  "hand-fortress": handFortress,
  "radar-city": radarCity,
};

export const MapSettingStyles = [...Object.values(MAP_SETTINGS).map((art) => art.styles), SceneryStyles];
