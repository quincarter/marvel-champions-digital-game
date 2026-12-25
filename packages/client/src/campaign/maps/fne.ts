/**
 * Fear No Evil's map (#1688): Hell's Kitchen as Daredevil hears it. Its five cases can be played in any order and each stands
 * where its scenario does; the Kingpin's tower comes last. Before every game two open cases get a mark, and one with three has
 * Failed without a game (MC60 p. 9 steps 1 to 4). A Completed case helps at every setup from then on and a Failed one hurts:
 * the two sides of its environment card (60205 to 60209).
 */
import type { CampaignMap, MapMemorySpec } from "./campaign-map.js";

/** What each case brings once it is Completed, until an Expert loss to the Kingpin turns it to Failed (MC60 p. 23). */
const HELPS: readonly MapMemorySpec[] = [
  { field: "completed.art-museum-heist", say: "map.fne.memory.museum" as const },
  { field: "completed.the-getaway", say: "map.fne.memory.getaway" as const },
  { field: "completed.protection-racket", say: "map.fne.memory.racket" as const },
  { field: "completed.the-raft-breakout", say: "map.fne.memory.raft" as const },
  { field: "completed.stop-the-presses", say: "map.fne.memory.presses" as const },
].map((memory) => ({ ...memory, is: true, ends: "failed" as const }));

export const FNE_MAP: CampaignMap = {
  setting: "radar-city",
  words: {
    sealed: "map.fne.sealed",
    sealedBody: "map.fne.sealedBody",
    next: "map.fne.next",
    back: "map.act.team",
  },
  // Nelson and Murdock's, where they stand until the first case is chosen.
  start: { wide: { x: 0.06, y: 0.86 }, tall: { x: 0.74, y: 0.05 } },
  places: [
    {
      kind: "issue",
      nodeId: "the-raft-breakout",
      afoot: true,
      name: "map.fne.raft",
      failed: "map.fne.failed.raft",
      spot: { wide: { x: 0.11, y: 0.32 }, tall: { x: 0.27, y: 0.11 } },
      window: { file: "raft-breakout-1", x: 560, y: 150, size: 560 },
      glow: "#59b8ff",
    },
    {
      kind: "issue",
      nodeId: "art-museum-heist",
      afoot: true,
      name: "map.fne.museum",
      failed: "map.fne.failed.museum",
      spot: { wide: { x: 0.27, y: 0.63 }, tall: { x: 0.73, y: 0.258 } },
      window: { file: "env-art-museum", x: 330, y: 10, size: 455 },
      glow: "#ffb23c",
    },
    {
      kind: "issue",
      nodeId: "stop-the-presses",
      afoot: true,
      name: "map.fne.bugle",
      failed: "map.fne.failed.presses",
      spot: { wide: { x: 0.43, y: 0.27 }, tall: { x: 0.27, y: 0.406 } },
      window: { file: "env-stop-the-presses", x: 180, y: 60, size: 800 },
      glow: "#ffe08a",
    },
    {
      kind: "issue",
      nodeId: "protection-racket",
      afoot: true,
      name: "map.fne.bar",
      failed: "map.fne.failed.racket",
      spot: { wide: { x: 0.56, y: 0.66 }, tall: { x: 0.73, y: 0.554 } },
      window: { file: "env-protection-racket", x: 700, y: 10, size: 585 },
      glow: "#4fd6a0",
    },
    {
      kind: "issue",
      nodeId: "the-getaway",
      afoot: true,
      name: "map.fne.streets",
      failed: "map.fne.failed.getaway",
      spot: { wide: { x: 0.71, y: 0.29 }, tall: { x: 0.27, y: 0.702 } },
      window: { file: "env-getaway", x: 760, y: 160, size: 620 },
      glow: "#ff6a5c",
    },
    {
      kind: "issue",
      nodeId: "kingpin",
      next: "map.fne.nextKingpin",
      afoot: true,
      name: "map.fne.tower",
      spot: { wide: { x: 0.88, y: 0.6 }, tall: { x: 0.73, y: 0.843 } },
      window: { file: "finale-1", x: 620, y: 60, size: 780 },
      glow: "#c98bff",
    },
  ],
  memories: [
    ...HELPS,
    { field: "trustEstablished", is: true, was: false, say: "map.fne.memory.trust" },
    { field: "maryDefeated", is: true, was: false, say: "map.fne.memory.mary" },
    { field: "removedTitles", say: "map.fne.memory.removed" },
  ],
  villains: {
    field: (nodeId) => `villain.${nodeId}`,
    names: {
      bullseye: "map.fne.villain.bullseye",
      electro: "map.fne.villain.electro",
      hammerhead: "map.fne.villain.hammerhead",
      purple_man: "map.fne.villain.purpleMan",
      typhoid_mary: "map.fne.villain.typhoidMary",
    },
  },
};
