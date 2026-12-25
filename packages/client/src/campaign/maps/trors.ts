/**
 * The Rise of Red Skull's map (#1688): the road Hydra takes with the stone, from the mountain lab it raids to the America it
 * rewrites. The places are the ones the box's own comic pages name (`stories/trors.ts`): P.E.G.A.S.U.S., the road Absorbing
 * Man holds, New York under Hydra's flag, Ellis Island and the White House. Its rulebook has nothing to visit between
 * scenarios (MC10 pp. 5-12), so there are no stops, only what each victory writes in the log.
 */
import type { CampaignMap } from "./campaign-map.js";

// The Quinjet is shot down before Taskmaster's issue (MC10 p. 10), so from there on the words do not mention it.
export const TRORS_MAP: CampaignMap = {
  setting: "hydra-america",
  words: { sealed: "map.trors.sealed", next: "map.trors.next", back: "map.act.team" },
  start: { wide: { x: -0.05, y: 0.18 }, tall: { x: 1.1, y: 0.01 } },
  places: [
    {
      kind: "issue",
      nodeId: "crossbones",
      name: "map.trors.pegasus",
      spot: { wide: { x: 0.11, y: 0.36 }, tall: { x: 0.26, y: 0.13 } },
      window: { file: "02-crossbones", x: 130, y: 890, size: 470 },
      glow: "#ff9a3c",
    },
    {
      kind: "issue",
      nodeId: "absorbing-man",
      name: "map.trors.road",
      spot: { wide: { x: 0.3, y: 0.6 }, tall: { x: 0.74, y: 0.301 } },
      window: { file: "02-crossbones", x: 1080, y: 1230, size: 440 },
      glow: "#8fd3ff",
    },
    {
      kind: "issue",
      nodeId: "taskmaster",
      next: "map.trors.nextOnFoot",
      afoot: true,
      name: "map.trors.city",
      spot: { wide: { x: 0.5, y: 0.33 }, tall: { x: 0.26, y: 0.472 } },
      window: { file: "04-hydra-tower", x: 1210, y: 1090, size: 450 },
      glow: "#4fd07a",
    },
    {
      kind: "issue",
      nodeId: "zola",
      next: "map.trors.nextOnFoot",
      afoot: true,
      name: "map.trors.island",
      spot: { wide: { x: 0.7, y: 0.6 }, tall: { x: 0.74, y: 0.643 } },
      window: { file: "05-taskmaster", x: 1240, y: 490, size: 420 },
      glow: "#c98bff",
    },
    {
      kind: "issue",
      nodeId: "red-skull",
      next: "map.trors.nextOnFoot",
      afoot: true,
      name: "map.trors.fortress",
      spot: { wide: { x: 0.89, y: 0.34 }, tall: { x: 0.26, y: 0.814 } },
      window: { file: "07-red-skull", x: 650, y: 1230, size: 470 },
      glow: "#ff3148",
    },
  ],
  memories: [
    { field: "techUpgrade", say: "map.trors.memory.tech" },
    { field: "experimental", say: "map.trors.memory.experimental" },
    { field: "delayCounters", say: "map.trors.memory.delay" },
    { field: "basicUpgrade", say: "map.trors.memory.condition" },
    { field: "rescuedAllies", say: "map.trors.memory.rescued" },
    { field: "hydraPrison", is: true, say: "map.trors.memory.prisonStands" },
    { field: "hydraPrison", is: false, say: "map.trors.memory.prison" },
    { field: "imprisonedAllies", say: "map.trors.memory.imprisoned" },
  ],
};
