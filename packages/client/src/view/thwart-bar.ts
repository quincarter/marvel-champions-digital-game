/**
 * What stops a basic thwart, in the cards' own names (#1298): "threat cannot be removed from Sinister Synchronization
 * (crisis icon: Team Leader on Doctor Octopus) or Light at the End (Taunting Presence)" rather than the engine's
 * message for the first scheme it refused ("a crisis icon blocks thwarting the main scheme"). Whether the thwart is
 * legal stays the engine's answer; this asks the engine why each scheme is blocked (`thwartBlockedOn`, the check its
 * own target validity makes) and names the card behind it (`threat-block.ts`).
 */
import {
  controllerOf,
  getPlayer,
  removalBlockOf,
  thwartBlockOf,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type LegalAction,
  type LegalActions,
  type PlayerId,
} from "@mc/engine";
import type { AbilityId } from "@mc/content";
import { t } from "../i18n/translate.js";
import { basicReasonWording, type Highlights } from "./highlights.js";
import { threatBlockCause, threatBlockedClause, type SchemeBlock } from "./threat-block.js";

/** Why `thwarterId`'s basic thwart cannot take threat off `schemeId`, as the engine reads it, or null. */
function blockOf(state: GameState, deps: EngineDeps, thwarterId: InstanceId, schemeId: InstanceId): SchemeBlock | null {
  const playerId = controllerOf(state, thwarterId);
  if (!playerId) return null;
  const block = thwartBlockOf(state, deps, { thwarterInstanceId: thwarterId, playerId, basic: true }, schemeId);
  return block ? { schemeInstanceId: schemeId, ...block } : null;
}

/** Why one scheme is barred to `thwarterId`, short enough to stand by it: "Crisis icon: Crowd Control"; else null. */
export function thwartRefusalWording(
  state: GameState,
  deps: EngineDeps,
  thwarterId: InstanceId,
  schemeId: InstanceId,
): string | null {
  const block = blockOf(state, deps, thwarterId, schemeId);
  const cause = block && threatBlockCause(state, block);
  if (cause) return cause.charAt(0).toUpperCase() + cause.slice(1);
  return state.instances[schemeId]?.threat === 0 ? t("refusal.noThreat") : null;
}

/** The same for a card's own ability, whose player's identity makes the thwart of a "(thwart)" one. */
export function abilityRemovalRefusal(
  state: GameState,
  deps: EngineDeps,
  use: {
    readonly playerId: PlayerId;
    readonly source: InstanceId;
    readonly abilityId: AbilityId;
    readonly thwart: boolean;
  },
  schemeId: InstanceId,
): string {
  const { playerId, source, abilityId } = use;
  const identity = use.thwart ? getPlayer(state, playerId)?.identity.instanceId : undefined;
  const block = identity
    ? thwartBlockOf(state, deps, { thwarterInstanceId: identity, playerId, abilityId }, schemeId)
    : removalBlockOf(state, deps, schemeId, source, false, abilityId);
  const cause = block && threatBlockCause(state, { schemeInstanceId: schemeId, ...block });
  return cause ? cause.charAt(0).toUpperCase() + cause.slice(1) : t("drag.threatStays");
}

/** The refused schemes of one basic thwart entry, each with its block; null when any of them is refused otherwise. */
function blocksOf(
  state: GameState,
  deps: EngineDeps,
  entry: Pick<LegalAction, "action" | "blockedTargets">,
): SchemeBlock[] | null {
  if (entry.action.kind !== "basicThwart") return null;
  const blocks: SchemeBlock[] = [];
  for (const target of entry.blockedTargets) {
    const block = blockOf(state, deps, entry.action.instanceId, target.instanceId);
    if (block === null) return null;
    blocks.push(block);
  }
  return blocks;
}

/**
 * `marks` with the Thwart button's reason, and each blocked scheme's hover, naming the card that keeps threat on the
 * scheme. Any reason it cannot name keeps the engine's words.
 */
export function withThwartBarWording(
  marks: Highlights,
  actions: LegalActions | null,
  state: GameState,
  deps: EngineDeps,
): Highlights {
  if (actions?.kind !== "turn" && actions?.kind !== "notYourTurn") return marks;
  const entries = [...actions.legal, ...actions.illegal].filter((entry) => entry.action.kind === "basicThwart");
  if (entries.length === 0) return marks;
  const blocked = new Map(marks.blocked);
  for (const entry of entries) {
    if (entry.action.kind !== "basicThwart") continue;
    for (const target of entry.blockedTargets) {
      if (marks.anyTarget.has(target.instanceId)) continue;
      const block = blockOf(state, deps, entry.action.instanceId, target.instanceId);
      const words = block && threatBlockedClause(state, [block]);
      if (words) blocked.set(target.instanceId, words);
    }
  }
  const refused = actions.illegal.find((entry) => entry.action.kind === "basicThwart");
  const blocks = refused && refused.reason === "no_valid_target" ? blocksOf(state, deps, refused) : null;
  const reason = blocks ? threatBlockedClause(state, blocks) : null;
  const words = refused && basicReasonWording("thwart", refused.reason, refused.message);
  const basics = reason
    ? marks.basics.map((basic) =>
        basic.action === "thwart" && !basic.enabled && basic.reason === words ? { ...basic, reason } : basic,
      )
    : marks.basics;
  return { ...marks, blocked, basics };
}
