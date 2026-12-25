/**
 * Sinister Motives' map (#1688): one bad night over New York, crossed by web. The places follow the box's comic pages
 * (`stories/sm.ts`): midtown, Oscorp, Mysterio's stage, where the Six gather and the last rooftop. Nothing is visited between
 * scenarios; what every victory moves is the city's trust, the reputation track (MC27 pp. 5, 22).
 */
import type { CampaignMap } from "./campaign-map.js";

export const SM_MAP: CampaignMap = {
  setting: "new-york",
  words: { sealed: "map.sm.sealed", next: "map.sm.next", back: "map.act.team" },
  start: { wide: { x: -0.05, y: 0.1 }, tall: { x: 1.1, y: 0.01 } },
  places: [
    {
      kind: "issue",
      nodeId: "sandman",
      name: "map.sm.avenue",
      spot: { wide: { x: 0.11, y: 0.57 }, tall: { x: 0.26, y: 0.13 } },
      window: { file: "02-p2-sandman", x: 440, y: 200, size: 400 },
      glow: "#f0c56a",
    },
    {
      kind: "issue",
      nodeId: "venom",
      name: "map.sm.oscorp",
      spot: { wide: { x: 0.31, y: 0.31 }, tall: { x: 0.74, y: 0.301 } },
      window: { file: "03-p3-oscorp", x: 930, y: 810, size: 430 },
      glow: "#ff6a3d",
    },
    {
      kind: "issue",
      nodeId: "mysterio",
      name: "map.sm.illusion",
      spot: { wide: { x: 0.5, y: 0.6 }, tall: { x: 0.26, y: 0.472 } },
      window: { file: "04-p4-mysterio", x: 40, y: 1040, size: 310 },
      glow: "#5be08a",
    },
    {
      kind: "issue",
      nodeId: "sinister-six",
      name: "map.sm.six",
      spot: { wide: { x: 0.69, y: 0.31 }, tall: { x: 0.74, y: 0.643 } },
      window: { file: "05-p5-six", x: 690, y: 250, size: 480 },
      glow: "#ffe14d",
    },
    {
      kind: "issue",
      nodeId: "venom-goblin",
      name: "map.sm.rooftop",
      spot: { wide: { x: 0.89, y: 0.56 }, tall: { x: 0.26, y: 0.814 } },
      window: { file: "06-p6-goblin", x: 990, y: 870, size: 400 },
      glow: "#c76bff",
    },
  ],
  memories: [
    { field: "reputation", say: "map.sm.memory.reputation" },
    { field: "communityService", say: "map.sm.memory.service" },
    { field: "shieldTech", say: "map.sm.memory.tech" },
    { field: "aspectAdvantage", say: "map.sm.memory.aspect" },
    { field: "planningAhead", say: "map.sm.memory.plan" },
    { field: "osbornTech", say: "map.sm.memory.osborn" },
    { field: "wakingNightmare", say: "map.sm.memory.nightmare" },
    { field: "lastOnesStanding", say: "map.sm.memory.standing" },
  ],
};
