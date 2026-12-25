/**
 * The Mad Titan's Shadow's map (#1688): five worlds on one page, after the Infinity Stones. The places are the ones its
 * scenarios are set in (MC21 pp. 6, 10, 16, 20, 24): Knowhere, Avengers Tower, Thanos's ship, Hel and Asgard. Nothing is
 * visited between scenarios; what a victory leaves behind is the campaign pool (MC21 p. 28), one yes-or-no box a card.
 */
import type { CampaignMap } from "./campaign-map.js";

export const MTS_MAP: CampaignMap = {
  setting: "five-worlds",
  words: { sealed: "map.mts.sealed", next: "map.mts.next", back: "map.act.team" },
  start: { wide: { x: -0.05, y: 0.18 }, tall: { x: 1.1, y: 0.01 } },
  places: [
    {
      kind: "issue",
      nodeId: "ebony-maw",
      name: "map.mts.knowhere",
      spot: { wide: { x: 0.11, y: 0.36 }, tall: { x: 0.26, y: 0.13 } },
      window: { file: "01-p1-titan", x: 330, y: 1136, size: 360 },
      glow: "#b06bff",
    },
    {
      kind: "issue",
      nodeId: "tower-defense",
      name: "map.mts.tower",
      spot: { wide: { x: 0.3, y: 0.6 }, tall: { x: 0.74, y: 0.301 } },
      window: { file: "02-p2-order", x: 1450, y: 370, size: 440 },
      glow: "#ff5a4d",
    },
    {
      kind: "issue",
      nodeId: "thanos",
      name: "map.mts.sanctuary",
      spot: { wide: { x: 0.5, y: 0.33 }, tall: { x: 0.26, y: 0.472 } },
      window: { file: "02-p2-order", x: 1545, y: 5, size: 350 },
      glow: "#ffb53c",
    },
    {
      kind: "issue",
      nodeId: "hela",
      next: "map.mts.nextHel",
      name: "map.mts.hel",
      spot: { wide: { x: 0.7, y: 0.6 }, tall: { x: 0.74, y: 0.643 } },
      window: { file: "04-p4-hel", x: 1250, y: 610, size: 340 },
      glow: "#4fe08a",
    },
    {
      kind: "issue",
      nodeId: "loki",
      name: "map.mts.asgard",
      spot: { wide: { x: 0.89, y: 0.34 }, tall: { x: 0.26, y: 0.814 } },
      window: { file: "05-p5-asgard", x: 1560, y: 420, size: 350 },
      glow: "#ffd94d",
    },
  ],
  memories: [
    { field: "cosmoInPool", is: true, say: "map.mts.memory.cosmo" },
    { field: "securityBreachInPool", is: true, say: "map.mts.memory.breach" },
    { field: "shawarmaInPool", is: true, say: "map.mts.memory.shawarma" },
    { field: "blackSwanInPool", is: true, say: "map.mts.memory.blackSwan" },
    { field: "avengersTowerDamaged", is: true, say: "map.mts.memory.tower" },
    { field: "systemShockInPool", is: true, say: "map.mts.memory.shock" },
    { field: "infinityStones1BCompleted", is: true, say: "map.mts.memory.stones" },
    { field: "nornStoneInPool", is: true, say: "map.mts.memory.norn" },
    { field: "odinInPool", is: true, say: "map.mts.memory.odin" },
  ],
};
