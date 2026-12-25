/**
 * The Galaxy's Most Wanted's map (#1688): from the Badoon ambush to Ronan's warship, with the market before every issue but
 * the first ("Between scenarios, players can spend the units recorded in their campaign log", MC16 p. 5). The portholes
 * look into the box's own comic pages (`stories/gmw.ts`).
 */
import type { CampaignMap, MapMarketSpec, MapPoint } from "./campaign-map.js";

const market = (before: string, wide: MapPoint, tall: MapPoint): MapMarketSpec => ({
  kind: "market",
  before,
  name: "map.gmw.market",
  spot: { wide, tall },
  window: { file: "knowhere-shop", x: 370, y: 70, size: 560 },
  glow: "#b6e13d",
});

export const GMW_MAP: CampaignMap = {
  setting: "space",
  words: { sealed: "map.sealedName", next: "map.next.fresh", back: "map.act.here" },
  start: { wide: { x: -0.06, y: 0.62 }, tall: { x: 1.1, y: 0.02 } },
  places: [
    {
      kind: "issue",
      nodeId: "brotherhood-of-badoon",
      name: "map.gmw.badoon",
      spot: { wide: { x: 0.1, y: 0.36 }, tall: { x: 0.27, y: 0.08 } },
      window: { file: "01-badoon", x: 545, y: 1092, size: 330 },
      glow: "#ff8a2b",
    },
    market("infiltrate-the-museum", { x: 0.2, y: 0.74 }, { x: 0.76, y: 0.161 }),
    {
      kind: "issue",
      nodeId: "infiltrate-the-museum",
      name: "map.gmw.museum",
      spot: { wide: { x: 0.31, y: 0.31 }, tall: { x: 0.32, y: 0.275 } },
      window: { file: "02-museum", x: 70, y: 430, size: 400 },
      glow: "#3cc8f0",
    },
    market("escape-the-museum", { x: 0.405, y: 0.71 }, { x: 0.79, y: 0.37 }),
    {
      kind: "issue",
      nodeId: "escape-the-museum",
      name: "map.gmw.roof",
      spot: { wide: { x: 0.51, y: 0.37 }, tall: { x: 0.26, y: 0.475 } },
      window: { file: "02-museum", x: 800, y: 1090, size: 410 },
      glow: "#ff3d5a",
    },
    market("nebula", { x: 0.61, y: 0.75 }, { x: 0.75, y: 0.575 }),
    {
      kind: "issue",
      nodeId: "nebula",
      name: "map.gmw.nebula",
      spot: { wide: { x: 0.71, y: 0.31 }, tall: { x: 0.33, y: 0.675 } },
      window: { file: "03-nebula", x: 130, y: 380, size: 400 },
      glow: "#b04dff",
    },
    market("ronan-the-accuser", { x: 0.8, y: 0.73 }, { x: 0.78, y: 0.775 }),
    {
      kind: "issue",
      nodeId: "ronan-the-accuser",
      name: "map.gmw.warship",
      spot: { wide: { x: 0.905, y: 0.35 }, tall: { x: 0.3, y: 0.875 } },
      window: { file: "05-ronan", x: 1530, y: 640, size: 350 },
      glow: "#2fd08a",
    },
  ],
  memories: [
    { field: "headhunterDefeated", say: "map.gmw.memory.headhunter" },
    { field: "collection", say: "map.gmw.memory.collection" },
    { field: "galacticArtifacts", say: "map.gmw.memory.artifacts" },
    { field: "powerStoneControl", say: "map.gmw.memory.stone" },
  ],
};
