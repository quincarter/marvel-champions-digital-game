/** A whole card's plates over its health (`view/foot-plates.ts`): the same plates the picture tiles have. */

import type { CharacterPanel } from "../../../view/board-model.js";
import { footPlateRects, guardWord } from "../../../view/foot-plates.js";
import type { Rect } from "../../../view/layout.js";
import { PLATE_HEIGHT } from "../../../view/picture-tile.js";
import { stampFade, statusEntries, statusTagWords } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { drawTilePlate } from "./tiles/tile-parts.js";

const PLATE_TYPE = 10;

export interface FootPlates {
  /** Where the highest of them starts: the foot itself where there is none, or only one on its way out. */
  readonly top: number;
  readonly draw: (dim: number) => void;
}

/** The plates of `panel` over `foot`, a fresh Tough stamping on and one just gone fading out. */
export function footPlates(
  ctx: BoardDrawContext,
  panel: CharacterPanel,
  span: Pick<Rect, "x" | "width">,
  foot: number,
  obstacles: readonly Rect[] = [],
): FootPlates {
  const { scene } = ctx;
  const guard = guardWord(panel);
  const plates = [
    ...(guard ? [{ words: guard, tone: "keyword" as const, ghost: null }] : []),
    ...statusEntries(ctx, panel)
      .filter(({ status }) => status === "tough")
      .map(({ status, count, ghost }) => ({ words: statusTagWords(status, count), tone: "tough" as const, ghost })),
  ];
  const words = plates.map((plate) => plate.words);
  const rects = footPlateRects(words, span, foot, obstacles);
  return {
    top: Math.min(foot, ...rects.filter((_at, index) => !plates[index]!.ghost).map((at) => at.y)),
    draw: (dim) =>
      plates.forEach(({ words, tone, ghost }, index) => {
        const at = rects[index]!;
        const from = scene.children.list.length;
        drawTilePlate(scene, at, words, tone, dim, Math.round((PLATE_TYPE * at.height) / PLATE_HEIGHT));
        if (ghost) return stampFade(scene, from, at, ghost, "out");
        const stamp = tone === "tough" ? ctx.motion.statusStamp(panel.instanceId, "tough") : null;
        if (stamp) stampFade(scene, from, at, stamp, "in");
      }),
  };
}
