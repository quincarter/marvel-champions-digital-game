/**
 * Shadowland's map (#1688): the way into the Hand's fortress. The places are the ones its three scenarios are played in: the
 * streets under the tenshu, the labyrinth inside, and the chamber where the ritual is cast (MC65 pp. 7, 11 and 16). Nothing is
 * visited between scenarios; a victory checks off the first villain, records who the corruption overpowered and a card for
 * each player (pp. 9, 10 and 15).
 */
import type { CampaignMap } from "./campaign-map.js";

export const SHADOWLAND_MAP: CampaignMap = {
  setting: "hand-fortress",
  words: { sealed: "map.shadowland.sealed", next: "map.shadowland.next", back: "map.act.team" },
  start: { wide: { x: -0.05, y: 0.86 }, tall: { x: 1.1, y: 0.04 } },
  places: [
    {
      kind: "issue",
      nodeId: "shadows-in-the-night",
      afoot: true,
      name: "map.shadowland.streets",
      spot: { wide: { x: 0.17, y: 0.62 }, tall: { x: 0.3, y: 0.2 } },
      window: { file: "shadowland-daredevil", x: 92, y: 112, size: 180 },
      glow: "#ff6a5c",
    },
    {
      kind: "issue",
      nodeId: "shadow-labyrinth",
      afoot: true,
      name: "map.shadowland.labyrinth",
      spot: { wide: { x: 0.5, y: 0.36 }, tall: { x: 0.7, y: 0.46 } },
      window: { file: "dojo", x: 205, y: 60, size: 400 },
      glow: "#7fd4ff",
    },
    {
      kind: "issue",
      nodeId: "heart-of-shadow",
      next: "map.shadowland.nextHeart",
      afoot: true,
      name: "map.shadowland.heart",
      spot: { wide: { x: 0.83, y: 0.62 }, tall: { x: 0.3, y: 0.715 } },
      window: { file: "throne", x: 190, y: 40, size: 330 },
      glow: "#ff5fe0",
    },
  ],
  memories: [
    { field: "removedVillains", from: "setup", say: "map.shadowland.memory.namesake" },
    { field: "removedVillains", say: "map.shadowland.memory.villain" },
    { field: "overpowering1", is: true, say: "map.shadowland.memory.overpowered" },
    { field: "overpowering2", is: true, say: "map.shadowland.memory.overpowered" },
    { field: "recordedCards", say: "map.shadowland.memory.recorded" },
  ],
};
