/**
 * Basic attacks and thwarts whose targets are still being worked out (#1365).
 *
 * The engine publishes each update once every basic power has one legal target (`legalActions`'
 * `basicPowerTargets: "first"`), marking the rest `targetsPending`; the store then asks the host for their whole entries
 * (`EngineHost.legalTargets`) and fills them in here. Until then the action bar draws those buttons as loading and the
 * board offers nothing for them (`scenes/board/controller.ts`), so a press never aims at a list that is not complete.
 */

import type { BasicPowerRef, IllegalAction, LegalAction, LegalActions } from "@mc/engine";

/** The basic powers a `turn` list left pending, in list order. */
export function pendingBasicPowers(actions: LegalActions): readonly BasicPowerRef[] {
  if (actions.kind !== "turn") return [];
  return actions.legal.flatMap((entry) =>
    entry.targetsPending && (entry.action.kind === "basicAttack" || entry.action.kind === "basicThwart")
      ? [entry.action]
      : [],
  );
}

const sameAction = (a: BasicPowerRef, b: LegalAction["action"]): boolean =>
  a.kind === b.kind && "instanceId" in b && a.instanceId === b.instanceId;

/**
 * The list with each pending entry replaced by its whole one (`entries[i]` answers `asked[i]`). Null when an answer is
 * not a legal entry for the same action, which the same state never gives: the caller then asks for the whole list.
 */
export function withFilledTargets(
  actions: LegalActions,
  asked: readonly BasicPowerRef[],
  entries: readonly (LegalAction | IllegalAction | null)[],
): LegalActions | null {
  if (actions.kind !== "turn" || entries.length !== asked.length) return null;
  const filled: LegalAction[] = [];
  for (const [index, ref] of asked.entries()) {
    const entry = entries[index];
    if (!entry || !("example" in entry) || !sameAction(ref, entry.action)) return null;
    filled.push(entry);
  }
  return {
    ...actions,
    legal: actions.legal.map((entry) => {
      if (!entry.targetsPending) return entry;
      return filled.find((whole) => sameAction(whole.action as BasicPowerRef, entry.action)) ?? entry;
    }),
  };
}

/**
 * The entries a press may act on: every basic attack, or every basic thwart, is left out while any of its kind is still
 * pending, as `highlights` holds the whole button. Otherwise a key press could pick the one character that is ready
 * and aim it before the player can choose another (the "Attack with" picker is skipped for one source).
 */
export function readyEntries(entries: readonly LegalAction[]): readonly LegalAction[] {
  const held = new Set(entries.filter((entry) => entry.targetsPending).map((entry) => entry.action.kind));
  return held.size === 0 ? entries : entries.filter((entry) => !held.has(entry.action.kind));
}

/**
 * The list with every basic attack, or every basic thwart, left out (legal and illegal alike) while any of its kind is
 * pending: what the board reads to mark targets, blocks and "A legal target for" lines (`highlights`, the attack and
 * thwart bars, Inspect). A pending entry's lists are partial, so reading any of that kind then could call a target
 * blocked that a character still being checked may attack. The marks come in with the filled list.
 */
export function settledActions(actions: LegalActions): LegalActions {
  if (actions.kind !== "turn" && actions.kind !== "notYourTurn") return actions;
  const held = new Set(actions.legal.filter((entry) => entry.targetsPending).map((entry) => entry.action.kind));
  if (held.size === 0) return actions;
  return {
    ...actions,
    legal: actions.legal.filter((entry) => !held.has(entry.action.kind)),
    illegal: actions.illegal.filter((entry) => !held.has(entry.action.kind)),
  };
}
