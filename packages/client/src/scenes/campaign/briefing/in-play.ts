/**
 * "In play when you start": the schemes and environments the issue's setup puts on the table, read off the game the
 * composed attempt deals (the engine's own setup, never a list of our own). Worked out once an attempt.
 */
import type { CardId } from "@mc/content";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";

const known = new WeakMap<object, readonly CardId[]>();
const SHOWN = new Set(["main_scheme", "side_scheme", "player_side_scheme", "environment"]);

/** The cards known for this attempt, or null while they have not been read (`readInPlay`). */
export function inPlayKnown(record: CampaignRecord): readonly CardId[] | null {
  return record.attempt ? (known.get(record.attempt) ?? null) : null;
}

/** Reads them; true when there is something new to draw. A setup that will not build shows none. */
export async function readInPlay(record: CampaignRecord): Promise<boolean> {
  const attempt = record.attempt;
  if (!attempt || known.has(attempt)) return false;
  let found: CardId[] = [];
  try {
    const [{ freshBaseline }, { campaignService }] = await Promise.all([
      import("../../../engine/session-core.js"),
      import("../../../session.js"),
    ]);
    const state = freshBaseline(campaignService().launchConfig(record));
    const ids = [state.mainScheme.instanceId, ...state.villainArea];
    for (const id of ids) {
      const cardId = state.instances[id]?.cardId;
      if (cardId && SHOWN.has(campaignCardsById().get(cardId)?.type ?? "") && !found.includes(cardId))
        found.push(cardId);
    }
  } catch {
    found = [];
  }
  known.set(attempt, found);
  return found.length > 0;
}
