/**
 * Everything that draws the mats, and all it needs to choose them: the card pool, the art, the player's progress and
 * choices. Brought in when a table first draws its ground (`playmat-layout.ts`), never just to place cards.
 */

import type Phaser from "phaser";
import { extras } from "../../progression/progression.js";
import { appSession } from "../../session.js";
import type { BoardLayout, Rect } from "../../view/layout.js";
import type { TableCast } from "../table-layout.js";
import { chosenMat } from "./mat-choice.js";
import { matOptionsOf } from "./mat-options.js";
import { drawMat } from "./mats.js";
import { currentOwnPicture } from "./own-picture.js";
import { matRects } from "./playmat-zones.js";

export { enterTable } from "./mat-entrance.js";
export { rollMats } from "./mat-rollout.js";
export { freeMats } from "./mats.js";

export function drawMats(scene: Phaser.Scene, layout: BoardLayout, area: Rect, cast?: TableCast): void {
  const mats = matRects(layout);
  const still = cast?.still ?? true;
  const options = matOptionsOf(appSession().settings);
  // Read only when asked for: it starts the picture's load.
  const own = !options.match && options.heroMat === "own" ? currentOwnPicture() : null;
  const choice = { options, who: extras(), own };
  const theirs = chosenMat("villain", cast?.villain ?? null, choice);
  if (mats.villain) drawMat(scene, mats.villain, area, "villain", theirs, still);
  if (mats.hero) drawMat(scene, mats.hero, area, "hero", chosenMat("hero", cast?.hero ?? null, choice), still);
  if (mats.lent) drawMat(scene, mats.lent, area, "lent", theirs, still);
}
