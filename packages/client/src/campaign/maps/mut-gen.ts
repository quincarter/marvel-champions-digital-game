/**
 * Mutant Genesis' map (#1688): from a speech in Washington to a rock in orbit. The places are the ones its scenarios and
 * comic pages are set in (MC32 pp. 6-21): the Capitol steps, the streets the Sentinels hunt in, their factory, the X-Mansion
 * and Asteroid M. Nothing is visited between scenarios; a victory records the side scheme that earns the next role
 * upgrades, who came out with the team, and the Future Past cards that will be back (MC32 pp. 7-16, 24).
 */
import type { CampaignMap } from "./campaign-map.js";

export const MUT_GEN_MAP: CampaignMap = {
  setting: "mutant-america",
  words: { sealed: "map.mut_gen.sealed", next: "map.mut_gen.next", back: "map.act.team" },
  start: { wide: { x: -0.05, y: 0.18 }, tall: { x: 1.1, y: 0.01 } },
  places: [
    {
      kind: "issue",
      nodeId: "sabretooth",
      name: "map.mut_gen.washington",
      spot: { wide: { x: 0.11, y: 0.36 }, tall: { x: 0.26, y: 0.13 } },
      window: { file: "01-washington", x: 1300, y: 705, size: 420 },
      glow: "#ffb347",
    },
    {
      kind: "issue",
      nodeId: "project-wideawake",
      name: "map.mut_gen.streets",
      spot: { wide: { x: 0.3, y: 0.6 }, tall: { x: 0.74, y: 0.301 } },
      window: { file: "03-sentinels", x: 300, y: 66, size: 560 },
      glow: "#ff6fd0",
    },
    {
      kind: "issue",
      nodeId: "master-mold",
      next: "map.mut_gen.nextMagneto",
      name: "map.mut_gen.factory",
      spot: { wide: { x: 0.5, y: 0.33 }, tall: { x: 0.26, y: 0.472 } },
      window: { file: "04-gyrich", x: 1440, y: 570, size: 290 },
      glow: "#6fd6ff",
    },
    {
      kind: "issue",
      nodeId: "mansion-attack",
      name: "map.mut_gen.mansion",
      spot: { wide: { x: 0.7, y: 0.6 }, tall: { x: 0.74, y: 0.643 } },
      window: { file: "05-mansion", x: 640, y: 760, size: 480 },
      glow: "#ffd23c",
    },
    {
      kind: "issue",
      nodeId: "magneto",
      next: "map.mut_gen.nextBlackbird",
      name: "map.mut_gen.asteroid",
      spot: { wide: { x: 0.89, y: 0.34 }, tall: { x: 0.26, y: 0.814 } },
      window: { file: "04-gyrich", x: 1370, y: 1430, size: 310 },
      glow: "#ff4fa0",
    },
  ],
  memories: [
    { field: "frightenedPolice", is: true, say: "map.mut_gen.memory.police" },
    { field: "enemyOfMyEnemy", is: true, say: "map.mut_gen.memory.truce" },
    { field: "findThePrisoners", is: true, say: "map.mut_gen.memory.prisoners" },
    { field: "surpriseAttack", is: true, say: "map.mut_gen.memory.surprise" },
    { field: "jubilee", is: true, say: "map.mut_gen.memory.jubilee" },
    { field: "jubilee", was: true, is: false, say: "map.mut_gen.memory.jubileeLost" },
    { field: "captives", distinct: true, say: "map.mut_gen.memory.captives" },
    { field: "heldAllies", say: "map.mut_gen.memory.held" },
    { field: "futurePastVictoryDisplay", say: "map.mut_gen.memory.futureBeaten" },
    { field: "futurePast", say: "map.mut_gen.memory.future" },
  ],
};
