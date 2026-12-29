/**
 * "Main and side schemes: Left / Right". Right mirrors the villain's mat block by block: piles, minions, villain,
 * schemes. Inside a block the order stays, and the hero's mat, the hand and the buttons never move.
 */

import type { LayoutOptionValues } from "../../settings.js";
import { mirrorBlocks } from "../mirror-blocks.js";
import type { PlacedZones } from "../table-layout.js";

export type SchemeSide = "left" | "right";

export const schemeSideOf = (stored: LayoutOptionValues | undefined): SchemeSide =>
  stored?.["schemes"] === "right" ? "right" : "left";

const BLOCKS = ["threat", "villain", "enemies", "encounter"] as const;

/** A small table's opened row (`opened`) spans the table or lies by your hero: it stays where it was placed. */
export const mirrorVillainMat = (placed: PlacedZones): PlacedZones => ({
  ...placed,
  zones: mirrorBlocks(placed.zones, BLOCKS),
});
