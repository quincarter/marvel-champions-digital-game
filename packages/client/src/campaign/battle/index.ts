import type { BattleBeat, BattleStory } from "./battle-story.js";
import { GMW_BATTLE } from "./gmw.js";
import { MTS_BATTLE } from "./mts.js";

/** Every box with battle lines, by campaign id. */
export const BATTLE_STORIES: Readonly<Record<string, BattleStory>> = { gmw: GMW_BATTLE, mts: MTS_BATTLE };

export function battleStoryFor(campaignId: string, nodeId: string): readonly BattleBeat[] {
  return BATTLE_STORIES[campaignId]?.[nodeId] ?? [];
}
