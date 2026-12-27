/**
 * The mats rolling out from opposite sides as a game is set up (#659): the villain's from the right, then the
 * player's from the left, the roll running ahead of its own edge. A mat's print is already on the table under a mask
 * that the roll opens, so nothing is drawn again while it moves. Off with the "roll out" option.
 *
 * A table changed to this layout partway wipes the same way, quicker and with no rolled end (`mat-entrance.ts`).
 */

import type Phaser from "phaser";
import { appSession } from "../../session.js";
import { setMask } from "../../ui/rex.js";
import type { BoardLayout, Rect } from "../../view/layout.js";
import type { TableSetting } from "../table-layout.js";
import { matOptionsOf } from "./mat-options.js";
import { matRects } from "./playmat-zones.js";

const VILLAIN = { from: 150, to: 1300 } as const;
const HERO = { from: 550, to: 1700 } as const;
/** A game of a campaign: the same roll, slower (1,500 ms a mat), so its own mat is seen to arrive. */
const CAMPAIGN = { villain: { from: 150, to: 1650 }, hero: { from: 550, to: 2050 } } as const;

/** When each mat opens, and whether a rolled end leads it. */
export interface MatWipe {
  readonly villain: { readonly from: number; readonly to: number };
  readonly hero: { readonly from: number; readonly to: number };
  readonly tube: boolean;
}
/** A mat's shadow reaches this far past it. */
const SPILL = 17;
const ROLL = 46;

export const SIMPLY_THERE: TableSetting = { durationMs: 0, pose: () => {} };

const ease = (p: number): number => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const through = (ms: number, span: { from: number; to: number }): number =>
  Math.max(0, Math.min(1, (ms - span.from) / (span.to - span.from)));

/** The rolled end of a mat, standing on its leading edge. */
function drawRoll(g: Phaser.GameObjects.Graphics, rect: Rect, edge: number, width: number): void {
  const x = edge - width / 2;
  const top = rect.y - 3;
  const height = rect.height + 6;
  const radius = width / 2;
  g.fillStyle(0x000000, 0.45).fillRoundedRect(x + 4, top + 8, width, height, radius);
  g.fillStyle(0x1b1f28, 1).fillRoundedRect(x, top, width, height, radius);
  // Dark at both sides and lit a little left of the middle, so it reads as round.
  g.fillStyle(0x3a4152, 1).fillRect(x + width * 0.22, top + 4, width * 0.45, height - 8);
  g.fillStyle(0xffffff, 0.22).fillRect(x + width * 0.36, top + 4, width * 0.14, height - 8);
}

export function rollMats(
  scene: Phaser.Scene,
  layout: BoardLayout,
  ground: readonly Phaser.GameObjects.GameObject[],
  wipe?: MatWipe,
): TableSetting {
  const first = ground[0];
  // The option is about a game starting: a wipe asked for by name is not.
  if (!first || (!wipe && !matOptionsOf(appSession().settings).rollOut)) return SIMPLY_THERE;
  const campaign = !wipe && appSession().store.state.config?.campaign !== undefined;
  const { villain, hero, tube } = wipe ?? { ...(campaign ? CAMPAIGN : { villain: VILLAIN, hero: HERO }), tube: true };
  const mats = matRects(layout);
  const box = scene.add.container(0, 0);
  scene.children.moveBelow(box, first);
  box.add([...ground]);
  const mask = scene.make.graphics({}, false);
  setMask(box, mask, "world");
  box.once("destroy", () => mask.destroy());
  // Just over the mats. Added last it is already above them, where `moveAbove` alone would leave it: down first.
  const roll = scene.add.graphics();
  scene.children.moveBelow(roll, box);
  scene.children.moveAbove(roll, box);

  const sides = [
    { rect: mats.villain, span: villain, fromRight: true },
    { rect: mats.hero, span: hero, fromRight: false },
  ];
  return {
    durationMs: hero.to,
    pose(ms) {
      if (!box.active) return;
      mask.clear().fillStyle(0xffffff, 1);
      roll.clear();
      for (const { rect, span, fromRight } of sides) {
        if (!rect) continue;
        const p = through(ms, span);
        if (p <= 0) continue;
        const open = (rect.width + SPILL * 2) * ease(p);
        const left = fromRight ? rect.x + rect.width + SPILL - open : rect.x - SPILL;
        mask.fillRect(left, rect.y - SPILL, open, rect.height + SPILL * 2);
        if (p >= 1 || !tube) continue;
        const across = rect.width * ease(p);
        const edge = fromRight ? rect.x + rect.width - across : rect.x + across;
        // The roll gets thinner as it runs out.
        drawRoll(roll, rect, edge, ROLL * (1 - 0.7 * p ** 4));
      }
    },
  };
}
