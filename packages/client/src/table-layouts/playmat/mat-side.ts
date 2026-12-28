/**
 * "Main and side schemes: Left / Right". Right mirrors the villain's mat block by block: piles, minions, villain,
 * schemes. Inside a block the order stays, and the hero's mat, the hand and the buttons never move. Imports types only:
 * placing the cards reads it.
 */

import { rectHull } from "../../view/rect-hull.js";
import type { Rect } from "../../view/layout.js";
import type { LayoutOptionValues } from "../../settings.js";
import type { PlacedZones } from "../table-layout.js";

export type SchemeSide = "left" | "right";

export const schemeSideOf = (stored: LayoutOptionValues | undefined): SchemeSide =>
  stored?.["schemes"] === "right" ? "right" : "left";

const BLOCKS = ["threat", "villain", "enemies", "encounter"] as const;

export function mirrorVillainMat(placed: PlacedZones): PlacedZones {
  const shown = BLOCKS.flatMap((name) => placed.zones[name] ?? []);
  if (shown.length === 0) return placed;
  const span = rectHull(shown);
  const zones = { ...placed.zones };
  for (const name of BLOCKS) {
    const rect: Rect | null | undefined = zones[name];
    if (rect) zones[name] = { ...rect, x: span.x * 2 + span.width - rect.x - rect.width };
  }
  const { opened } = placed;
  if (!opened || (opened.group !== "schemes" && opened.group !== "enemies")) return { ...placed, zones };
  const rect = { ...opened.rect, x: span.x * 2 + span.width - opened.rect.x - opened.rect.width };
  return { ...placed, zones, opened: { group: opened.group, rect } };
}
