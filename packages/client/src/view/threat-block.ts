/**
 * What keeps threat on a scheme, in the cards' own names (#1295, #1298): "Sinister Synchronization (crisis icon: Team
 * Leader on Hobgoblin)", "Light at the End (Taunting Presence on Kraven the Hunter)". The engine decides that a removal
 * is stopped and which cards stop it (`removalBlockOf`, `thwartBlockOf`: RRG 1.8 "Crisis Icon", p. 14; "Patrol", p. 32;
 * a "threat cannot be removed" constant); this only words what it reported, and words nothing it cannot name.
 */
import type { GameState, InstanceId, RemovalBlock } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { cardName } from "./names-shown.js";

/** One scheme's block, as the engine reported it. */
export interface SchemeBlock extends RemovalBlock {
  readonly schemeInstanceId: InstanceId;
  /** Each source's host when the engine recorded the block (`choiceFoundNothing`); absent, the current host is read. */
  readonly hosts?: readonly (InstanceId | null)[];
}

/** "Team Leader on Hobgoblin" for an attachment, else the card's name. */
function withHost(state: GameState, block: SchemeBlock, id: InstanceId): string {
  const index = block.sources.indexOf(id);
  const recorded = block.hosts && index >= 0 ? block.hosts[index] : undefined;
  const host = recorded !== undefined ? recorded : (state.instances[id]?.attachedTo ?? null);
  return host
    ? t("threatBlock.onHost", { card: cardName(state, id), host: cardName(state, host) })
    : cardName(state, id);
}

/**
 * The cause of one block, in a few words, or null when no card can be named for it: "crisis icon: Team Leader on
 * Hobgoblin", "an engaged patrol minion", "Taunting Presence on Kraven the Hunter", "its own text".
 */
export function threatBlockCause(state: GameState, block: SchemeBlock): string | null {
  if (block.reason === "patrol") return t("threatBlock.patrol");
  if (block.sources.length === 0) return null;
  if (block.reason === "crisis")
    return t("threatBlock.crisis", { cards: block.sources.map((id) => withHost(state, block, id)).join(", ") });
  // A scheme's own "threat cannot be removed from this scheme" is said as the scheme's own text.
  const others = block.sources.filter((id) => id !== block.schemeInstanceId);
  if (others.length === 0) return t("threatBlock.ownText");
  return others.map((id) => withHost(state, block, id)).join(", ");
}

/**
 * "threat cannot be removed from Sinister Synchronization (crisis icon: Team Leader on Hobgoblin) or Light at the End
 * (Taunting Presence on Kraven the Hunter)", or null when any one block cannot be named (the caller keeps its plainer
 * words then).
 */
export function threatBlockedClause(state: GameState, blocks: readonly SchemeBlock[]): string | null {
  if (blocks.length === 0) return null;
  const parts: string[] = [];
  for (const block of blocks) {
    const cause = threatBlockCause(state, block);
    if (cause === null) return null;
    parts.push(t("threatBlock.scheme", { scheme: cardName(state, block.schemeInstanceId), cause }));
  }
  return t("threatBlock.clause", { schemes: parts.join(t("threatBlock.or")) });
}
