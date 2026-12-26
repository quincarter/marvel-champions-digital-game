/**
 * Age of Apocalypse's map (#1688): a time that went wrong, and the way out of it. The places are the ones its scenarios and
 * comic pages are set in (MC45 pp. 7-21): the burning institute, the X-Men's headquarters, Apocalypse's citadel, the time
 * machine Dark Beast built, and Cairo on the day it all began. Nothing is visited between scenarios; a victory records how the
 * mission ended, which the rest of the campaign carries (MC45 p. 24), and whether an Overseer was beaten.
 */
import type { CampaignMap } from "./campaign-map.js";

export const AOA_MAP: CampaignMap = {
  setting: "broken-time",
  words: { sealed: "map.aoa.sealed", next: "map.aoa.next", back: "map.act.team" },
  start: { wide: { x: -0.05, y: 0.2 }, tall: { x: 1.1, y: 0.01 } },
  places: [
    {
      kind: "issue",
      nodeId: "unus",
      next: "map.aoa.nextFire",
      name: "map.aoa.institute",
      spot: { wide: { x: 0.11, y: 0.34 }, tall: { x: 0.26, y: 0.13 } },
      window: { file: "01-institute", x: 880, y: 1290, size: 380 },
      glow: "#ffb347",
    },
    {
      kind: "issue",
      nodeId: "four-horsemen",
      name: "map.aoa.hideout",
      spot: { wide: { x: 0.3, y: 0.62 }, tall: { x: 0.74, y: 0.301 } },
      window: { file: "03-horsemen", x: 500, y: 930, size: 460 },
      glow: "#ffe08a",
    },
    {
      kind: "issue",
      nodeId: "apocalypse",
      name: "map.aoa.citadel",
      spot: { wide: { x: 0.5, y: 0.36 }, tall: { x: 0.26, y: 0.472 } },
      window: { file: "04-citadel", x: 1370, y: 470, size: 400 },
      glow: "#5cf2c4",
    },
    {
      kind: "issue",
      nodeId: "dark-beast",
      next: "map.aoa.nextMachine",
      afoot: true,
      name: "map.aoa.machine",
      spot: { wide: { x: 0.7, y: 0.62 }, tall: { x: 0.74, y: 0.643 } },
      window: { file: "05-dark-beast", x: 1010, y: 800, size: 340 },
      glow: "#59d8ff",
    },
    {
      kind: "issue",
      nodeId: "en-sabah-nur",
      next: "map.aoa.nextCairo",
      name: "map.aoa.cairo",
      spot: { wide: { x: 0.89, y: 0.34 }, tall: { x: 0.26, y: 0.814 } },
      window: { file: "07-pyramid", x: 1290, y: 1060, size: 400 },
      glow: "#ffd23c",
    },
  ],
  memories: [
    { field: "resultLiberate", option: "defeated", say: "map.aoa.memory.liberate" },
    { field: "resultLiberate", option: "notDefeated", say: "map.aoa.memory.liberateFailed" },
    { field: "resultEvacuate", option: "defeated", say: "map.aoa.memory.evacuate" },
    { field: "resultEvacuate", option: "notDefeated", say: "map.aoa.memory.evacuateFailed" },
    { field: "resultSabotage", option: "defeated", say: "map.aoa.memory.sabotage" },
    { field: "resultSabotage", option: "notDefeated", say: "map.aoa.memory.sabotageFailed" },
    { field: "resultFind", option: "defeated", say: "map.aoa.memory.find" },
    { field: "resultFind", option: "notDefeated", say: "map.aoa.memory.findFailed" },
    { field: "overseerDefeated", is: true, say: "map.aoa.memory.overseer" },
  ],
};
