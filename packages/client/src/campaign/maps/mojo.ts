/**
 * MojoMania's map (#1688): Mojo's studio, one set for each episode. The places are the ones its three scenarios are played on:
 * the Mojo-seum's arena, the set Spiral walked off, and the room of screens Mojo runs it all from. Nothing is visited between
 * scenarios; a victory checks off the genre sets it used and records whether Longshot was in play and a card for each player
 * (insert pp. 9 and 14).
 */
import type { CampaignMap } from "./campaign-map.js";

export const MOJO_MAP: CampaignMap = {
  setting: "on-air",
  words: { sealed: "map.mojo.sealed", next: "map.mojo.next", back: "map.act.team" },
  start: { wide: { x: -0.05, y: 0.8 }, tall: { x: 1.1, y: 0.02 } },
  places: [
    {
      kind: "issue",
      nodeId: "magog",
      afoot: true,
      name: "map.mojo.arena",
      spot: { wide: { x: 0.17, y: 0.33 }, tall: { x: 0.3, y: 0.2 } },
      window: { file: "01-broadcast", x: 370, y: 150, size: 330 },
      glow: "#ffd23c",
    },
    {
      kind: "issue",
      nodeId: "spiral",
      next: "map.mojo.nextSpiral",
      afoot: true,
      name: "map.mojo.set",
      spot: { wide: { x: 0.5, y: 0.66 }, tall: { x: 0.7, y: 0.46 } },
      window: { file: "spiral", x: 560, y: 0, size: 500 },
      glow: "#ff7ad9",
    },
    {
      kind: "issue",
      nodeId: "mojo",
      next: "map.mojo.nextFinale",
      afoot: true,
      name: "map.mojo.screens",
      spot: { wide: { x: 0.83, y: 0.4 }, tall: { x: 0.3, y: 0.715 } },
      window: { file: "mojo-looms", x: 370, y: 220, size: 600 },
      glow: "#6be8ff",
    },
  ],
  memories: [
    { field: "longshotInPlay", is: true, say: "map.mojo.memory.longshot" },
    { field: "recordedCards", say: "map.mojo.memory.recorded" },
    { field: "modularSets", say: "map.mojo.memory.sets" },
  ],
};
