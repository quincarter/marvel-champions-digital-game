import type { BattleBeat, BattleStory } from "./battle-story.js";
import { AOA_BATTLE } from "./aoa.js";
import { AOS_BATTLE } from "./aos.js";
import { FNE_BATTLE } from "./fne.js";
import { GMW_BATTLE } from "./gmw.js";
import { MOJO_BATTLE } from "./mojo.js";
import { MTS_BATTLE } from "./mts.js";
import { MUT_GEN_BATTLE } from "./mut_gen.js";
import { NEXT_EVOL_BATTLE } from "./next_evol.js";
import { SHADOWLAND_BATTLE } from "./shadowland.js";
import { SM_BATTLE } from "./sm.js";
import { TRORS_BATTLE } from "./trors.js";

const BOXES: Readonly<Record<string, BattleStory>> = {
  aoa: AOA_BATTLE,
  aos: AOS_BATTLE,
  fne: FNE_BATTLE,
  gmw: GMW_BATTLE,
  mojo: MOJO_BATTLE,
  mts: MTS_BATTLE,
  mut_gen: MUT_GEN_BATTLE,
  next_evol: NEXT_EVOL_BATTLE,
  shadowland: SHADOWLAND_BATTLE,
  sm: SM_BATTLE,
  trors: TRORS_BATTLE,
};

/**
 * A campaign's battle lines by node: the one way in, so that a community pack's campaign can be answered here too.
 */
export function battleStoryOf(campaignId: string): BattleStory {
  return Object.hasOwn(BOXES, campaignId) ? BOXES[campaignId]! : {};
}

/** The campaigns that ship with battle lines. */
export const BATTLE_CAMPAIGNS: readonly string[] = Object.keys(BOXES);

export function battleStoryFor(campaignId: string, nodeId: string): readonly BattleBeat[] {
  return battleStoryOf(campaignId)[nodeId] ?? [];
}
