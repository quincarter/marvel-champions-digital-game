/**
 * NeXt Evolution's map (#1688): the ground cut open, from the Morlocks' tunnels to the portal Stryfe takes. The places are the
 * ones its scenarios and comic pages are set in (MC40 pp. 6-19): the tunnels, the construction site the Marauders run to, the
 * State Home for Foundlings in Omaha, the laboratory under it, and Stryfe's own time. Nothing is visited between scenarios; a
 * victory records the Marauders beaten, the Morlocks saved, the environments earned and how badly Hope was hurt.
 */
import type { CampaignMap } from "./campaign-map.js";

export const NEXT_EVOL_MAP: CampaignMap = {
  setting: "underground",
  words: { sealed: "map.next_evol.sealed", next: "map.next_evol.next", back: "map.act.team" },
  start: { wide: { x: 0.03, y: -0.05 }, tall: { x: 1.1, y: 0.01 } },
  places: [
    {
      kind: "issue",
      nodeId: "morlock-siege",
      name: "map.next_evol.tunnels",
      spot: { wide: { x: 0.11, y: 0.66 }, tall: { x: 0.26, y: 0.13 } },
      window: { file: "01-graymalkin", x: 1280, y: 250, size: 360 },
      glow: "#9be86a",
    },
    {
      kind: "issue",
      nodeId: "on-the-run",
      next: "map.next_evol.nextTrail",
      afoot: true,
      name: "map.next_evol.site",
      spot: { wide: { x: 0.3, y: 0.29 }, tall: { x: 0.74, y: 0.301 } },
      window: { file: "02-construction", x: 590, y: 1160, size: 330 },
      glow: "#ffc02e",
    },
    {
      kind: "issue",
      nodeId: "juggernaut",
      name: "map.next_evol.home",
      spot: { wide: { x: 0.5, y: 0.29 }, tall: { x: 0.26, y: 0.472 } },
      window: { file: "04-omaha", x: 1120, y: 740, size: 420 },
      glow: "#ff6a4a",
    },
    {
      kind: "issue",
      nodeId: "mister-sinister",
      next: "map.next_evol.nextLift",
      afoot: true,
      name: "map.next_evol.lab",
      spot: { wide: { x: 0.7, y: 0.66 }, tall: { x: 0.74, y: 0.643 } },
      window: { file: "05-elevator", x: 1230, y: 930, size: 340 },
      glow: "#7dff6a",
    },
    {
      kind: "issue",
      nodeId: "stryfe",
      next: "map.next_evol.nextPortal",
      afoot: true,
      name: "map.next_evol.portal",
      spot: { wide: { x: 0.89, y: 0.36 }, tall: { x: 0.26, y: 0.814 } },
      window: { file: "06-portal", x: 1430, y: 690, size: 360 },
      glow: "#ff6fe6",
    },
  ],
  memories: [
    { field: "maraudersDefeated", distinct: true, say: "map.next_evol.memory.marauders" },
    { field: "morlocksSaved", say: "map.next_evol.memory.morlocks" },
    { field: "hopeDamage3", say: "map.next_evol.memory.hope" },
    { field: "hopeDamage4", say: "map.next_evol.memory.hope" },
    { field: "environmentsEarned", say: "map.next_evol.memory.earned" },
    // Won with its scheme defeated or not, the scheme's encounter card stays in (MC40 p. 7).
    { field: "encounterCards", from: "setup", say: "map.next_evol.memory.encounter" },
  ],
};
