/**
 * Agents of S.H.I.E.L.D.'s map (#1688): the board the case is pinned to. The places are the ones its scenarios and comic
 * pages are set in (MC50 pp. 9-18): an unused subway tunnel, the A.I.M. embassy, the laboratory on A.I.M. Island, the airport
 * the team flies home to, and the Executive Board. Nothing is visited between scenarios; each victory records what was left in
 * play for a later one, the Board's secrets, and whether a clean Board member earned the team an evidence card.
 */
import type { CampaignMap } from "./campaign-map.js";

export const AOS_MAP: CampaignMap = {
  setting: "case-board",
  words: { sealed: "map.aos.sealed", next: "map.aos.next", back: "map.act.team" },
  start: { wide: { x: -0.05, y: 0.2 }, tall: { x: 1.1, y: 0.01 } },
  places: [
    {
      kind: "issue",
      nodeId: "black-widow",
      name: "map.aos.tunnel",
      spot: { wide: { x: 0.11, y: 0.34 }, tall: { x: 0.26, y: 0.13 } },
      window: { file: "01-garza", x: 860, y: 260, size: 430 },
      glow: "#5fe3d0",
    },
    {
      kind: "issue",
      nodeId: "batroc",
      name: "map.aos.embassy",
      spot: { wide: { x: 0.3, y: 0.62 }, tall: { x: 0.74, y: 0.301 } },
      window: { file: "02-embassy", x: 420, y: 920, size: 500 },
      glow: "#ffe14d",
    },
    {
      kind: "issue",
      nodeId: "modok",
      next: "map.aos.nextDive",
      name: "map.aos.laboratory",
      spot: { wide: { x: 0.5, y: 0.36 }, tall: { x: 0.26, y: 0.472 } },
      window: { file: "03-laboratory", x: 930, y: 830, size: 480 },
      glow: "#ff9a3c",
    },
    {
      kind: "issue",
      nodeId: "thunderbolts",
      next: "map.aos.nextHome",
      name: "map.aos.airport",
      spot: { wide: { x: 0.7, y: 0.62 }, tall: { x: 0.74, y: 0.643 } },
      window: { file: "04-thunderbolts", x: 1090, y: 370, size: 420 },
      glow: "#8fb8ff",
    },
    {
      kind: "issue",
      nodeId: "baron-zemo",
      next: "map.aos.nextBoard",
      afoot: true,
      name: "map.aos.board",
      spot: { wide: { x: 0.89, y: 0.34 }, tall: { x: 0.26, y: 0.814 } },
      window: { file: "06-board", x: 700, y: 60, size: 440 },
      glow: "#7dff8a",
    },
  ],
  memories: [
    // Only how many: after a lost scenario 5 the evidence is prepared again, so an old card's clue no longer holds (MC50 p. 19).
    { field: "evidence", say: "map.aos.memory.evidence" },
    { field: "minionsAndSideSchemes", say: "map.aos.memory.alert" },
    { field: "rescuedCaptives", say: "map.aos.memory.captives" },
    { field: "adaptoidEnvironments", say: "map.aos.memory.adaptoids" },
    { field: "survivingThunderbolts", say: "map.aos.memory.thunderbolts" },
    // A member turned stays turned (MC50 p. 6), so only the issue it happened in says so.
    { field: "secrets1", turnedSince: "secrets1", say: "map.aos.memory.turned" },
    { field: "secrets2", turnedSince: "secrets1", say: "map.aos.memory.turned" },
    { field: "secrets3", turnedSince: "secrets2", say: "map.aos.memory.turned" },
    { field: "secrets4", turnedSince: "secrets3", say: "map.aos.memory.turned" },
    { field: "secrets1", say: "map.aos.memory.secrets" },
    { field: "secrets2", say: "map.aos.memory.secrets" },
    { field: "secrets3", say: "map.aos.memory.secrets" },
    { field: "secrets4", say: "map.aos.memory.secrets" },
  ],
};
