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
import type { BoardLayout } from "../../view/layout.js";
import { CAMPAIGN_ROLL, drawRoll, rollEase, rollThrough, rollWidth } from "../mat-roll.js";
import type { TableSetting } from "../table-layout.js";
import { matOptionsOf } from "./mat-options.js";
import { matRects } from "./playmat-zones.js";

const VILLAIN = { from: 150, to: 1300 } as const;
const HERO = { from: 550, to: 1700 } as const;
/** When each mat opens, and whether a rolled end leads it. */
export interface MatWipe {
  readonly villain: { readonly from: number; readonly to: number };
  readonly hero: { readonly from: number; readonly to: number };
  readonly tube: boolean;
}
/** A mat's shadow reaches this far past it. */
const SPILL = 17;

export const SIMPLY_THERE: TableSetting = { durationMs: 0, pose: () => {} };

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
  const { villain, hero, tube } = wipe ?? {
    ...(campaign ? CAMPAIGN_ROLL : { villain: VILLAIN, hero: HERO }),
    tube: true,
  };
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
        const p = rollThrough(ms, span);
        if (p <= 0) continue;
        const open = (rect.width + SPILL * 2) * rollEase(p);
        const left = fromRight ? rect.x + rect.width + SPILL - open : rect.x - SPILL;
        mask.fillRect(left, rect.y - SPILL, open, rect.height + SPILL * 2);
        if (p >= 1 || !tube) continue;
        const across = rect.width * rollEase(p);
        const edge = fromRight ? rect.x + rect.width - across : rect.x + across;
        drawRoll(roll, rect, edge, rollWidth(p));
      }
    },
  };
}
