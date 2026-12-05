/**
 * Ties for a constant's `TargetQuery.rankedBy` ("The minion in play with the lowest SCH gets +1 ATK and +1 SCH",
 * community pack `the-thing-dh`, Pulling The Strings; issue #1183). One card gets the modifier. With several tied for
 * first, a player chooses which: the first player for an encounter card (RRG 1.8 "First Player", p. 19), the card's
 * controller for a player card (RRG 1.8 "Choose", p. 12). The card chosen may stay chosen while it is still tied (FFG
 * ruling March 16, 2025, Thunderbolt Backup: "the first player can choose to have it remain").
 *
 * Kept in step between frames (`checkStateTriggers`), as `treat-as.ts` `syncRuleTreatments` is, in
 * `GameState.rankedPicks`: the holder of each ranked query of each constant in play. A tie that forms asks once; the
 * answer (a `resolveChoice` command, so a replay asks and answers the same) is stored as chosen and kept while it is
 * among the tied best. A tie that breaks clears it (the single best holds the modifier), and a tie that forms again asks
 * again. While the question is open the card that held the modifier before keeps it, so nothing moves before the
 * player has answered. A modifier whose `while` condition is false is left out: its tie asks nothing, and its pick is
 * dropped (unless an active modifier of the same query keeps it), so a tie still standing when it turns on asks then.
 */

import type { AbilityRegistry } from "./abilities.js";
import type { ChoicePrompt } from "./choices.js";
import { type Ctx, requestChoice } from "./ctx.js";
import type { InstanceId, PlayerId } from "./ids.js";
import {
  AFFECTED_SLOT,
  constantAbilityRefs,
  constantSources,
  constantYouOf,
  controllerOf,
  evaluate,
  isPlayerCard,
  rankedPickKey,
  rankedTiedBest,
  reachOf,
  type EffectContext,
} from "./select.js";
import type { Predicate, RankedBy, TargetQuery } from "./spec.js";
import { playerOrder } from "./query.js";
import type { GameState, RankedPick } from "./state.js";
import { firstPlayerOfCard } from "./team-phases.js";
import { displayNameOf } from "./visibility.js";

const registriesWithRanked = new WeakMap<AbilityRegistry, boolean>();

/** Whether any constant in the registry has a modifier targeting a `rankedBy` query; games without one skip the sync. */
function hasRankedConstant(registry: AbilityRegistry): boolean {
  let known = registriesWithRanked.get(registry);
  if (known === undefined) {
    known = Object.values(registry).some(
      (definition) =>
        definition.trigger.kind === "constant" &&
        rankedTargetsOf(definition.trigger).some((part) => part.target.rankedBy !== undefined),
    );
    registriesWithRanked.set(registry, known);
  }
  return known;
}

/** One ranked part of a constant: its target, its `while`, and whether its reader binds the affected card. */
interface RankedPart {
  readonly target: TargetQuery;
  readonly while?: Predicate;
  /**
   * `modifiersFor` reads a modifier's `while` with the card it would go to bound (`AFFECTED_SLOT`); `keywords.ts`
   * `scanGrantedKeywords` reads a keyword grant's `while` without it. The sync reads each as its own reader does, so
   * a tie is asked exactly when the part it is for applies.
   */
  readonly bindsAffected: boolean;
}

/**
 * The parts of a constant whose target may rank: its stat modifiers, then its keyword grants ("the minion with the most
 * remaining hit points engaged with each player gains villainous", New York Villainy B, #1223). A grant and a modifier
 * with the same query share one pick, as two modifiers do.
 */
function rankedTargetsOf(trigger: {
  readonly modifiers?: readonly { readonly target: TargetQuery; readonly while?: Predicate }[];
  readonly keywordGrants?: readonly { readonly target: TargetQuery; readonly while?: Predicate }[];
}): readonly RankedPart[] {
  const part =
    (bindsAffected: boolean) =>
    (one: { readonly target: TargetQuery; readonly while?: Predicate }): RankedPart => ({
      target: one.target,
      ...(one.while ? { while: one.while } : {}),
      bindsAffected,
    });
  return [...(trigger.modifiers ?? []).map(part(true)), ...(trigger.keywordGrants ?? []).map(part(false))];
}

/** Who breaks a tie for `sourceId`'s constant: a player card's controller, else the first player (of its side). */
function tieChooser(state: GameState, sourceId: InstanceId): PlayerId {
  return (isPlayerCard(state, sourceId) ? controllerOf(state, sourceId) : null) ?? firstPlayerOfCard(state, sourceId);
}

interface TieToAsk {
  readonly key: string;
  readonly sourceId: InstanceId;
  readonly ranked: RankedBy;
  readonly tied: readonly InstanceId[];
  readonly group: PlayerId | undefined;
}

/**
 * The groups a ranking is split into: one per player in player order for `per: "engagedPlayer"` (each player's engaged
 * matches rank on their own), else one, the whole pool (`undefined`).
 */
function rankedGroups(state: GameState, ranked: RankedBy): readonly (PlayerId | undefined)[] {
  return ranked.per === "engagedPlayer" ? playerOrder(state).map((player) => player.playerId) : [undefined];
}

/**
 * Brings `GameState.rankedPicks` in step with the constants in play, and asks for the first new tie it finds (in
 * `constantSources` order). Returns true when it asked. Modifiers of one constant with the same query share one pick
 * ("+1 ATK and +1 SCH" go to the same minion).
 */
export function syncRankedPicks(ctx: Ctx): boolean {
  if (!hasRankedConstant(ctx.deps.abilities) && ctx.state.rankedPicks === undefined) return false;
  const state = ctx.state;
  const before = state.rankedPicks ?? {};
  const next: Record<string, RankedPick> = {};
  let ask: TieToAsk | null = null;
  for (const sourceId of constantSources(state, ctx.deps)) {
    for (const ref of constantAbilityRefs(state, sourceId, ctx.deps)) {
      const definition = ctx.deps.abilities[ref.id];
      if (definition?.trigger.kind !== "constant") continue;
      // The context `modifiersFor` reads the modifier's target in, so the tie found here is the tie it sees.
      const context: EffectContext = {
        selfInstanceId: sourceId,
        controllerId: constantYouOf(state, sourceId),
        event: null,
        bindings: {},
        deps: ctx.deps,
        ...reachOf(definition),
      };
      for (const modifier of rankedTargetsOf(definition.trigger)) {
        const { target } = modifier;
        const ranked = target.rankedBy;
        if (!ranked) continue;
        for (const group of rankedGroups(state, ranked)) {
          const key = rankedPickKey(sourceId, target, group);
          // Modifiers of one query share its pick: the first active one keeps it for all of them.
          if (next[key]) continue;
          const tied = rankedTiedBest(state, target, ranked, context, group);
          const [first] = tied;
          if (first === undefined) continue;
          // Engine reading (no official source): a "while" constant's tie pick is dropped while its condition is false
          // and asked again when it turns on (RRG 1.8 "Ability" p. 4: active "anytime the specific condition is met";
          // FFG ruling March 16, 2025, Thunderbolt Backup: the tied holder "can" be chosen to remain, a fresh choice).
          // A modifier whose `while` is false grants nothing, so its tie asks nothing, and a pick stored for its query is
          // dropped unless another active modifier shares it. Read as `modifiersFor` reads it, with the card the modifier
          // would go to bound (`AFFECTED_SLOT`): active when it holds for any card tied for first. A keyword grant's is
          // read as `scanGrantedKeywords` reads it, with nothing bound (`RankedPart.bindsAffected`).
          const condition = modifier.while;
          const active =
            !condition ||
            (modifier.bindsAffected
              ? tied.some((id) =>
                  evaluate(state, condition, { ...context, bindings: { ...context.bindings, [AFFECTED_SLOT]: [id] } }),
                )
              : evaluate(state, condition, context));
          if (!active) continue;
          if (tied.length === 1) {
            next[key] = { instanceId: first, chosen: false };
            continue;
          }
          const held = before[key];
          const stillTied = held !== undefined && tied.includes(held.instanceId);
          if (held?.chosen && stillTied) {
            next[key] = held;
            continue;
          }
          const holder = stillTied ? held.instanceId : first;
          next[key] = { instanceId: holder, chosen: false };
          ask ??= { key, sourceId, ranked, tied: [holder, ...tied.filter((id) => id !== holder)], group };
        }
      }
    }
  }
  if (!samePicks(before, next)) {
    if (Object.keys(next).length > 0) ctx.state = { ...ctx.state, rankedPicks: next };
    else {
      const { rankedPicks: _dropped, ...rest } = ctx.state;
      ctx.state = rest;
    }
  }
  if (!ask || ctx.state.pendingChoice) return false;
  const prompt: ChoicePrompt = {
    kind: "chooseRankedTie",
    key: ask.key,
    sourceInstanceId: ask.sourceId,
    ranked: ask.ranked,
    ...(ask.group !== undefined ? { group: ask.group } : {}),
  };
  requestChoice(ctx, {
    playerId: tieChooser(ctx.state, ask.sourceId),
    prompt,
    options: ask.tied.map((id) => ({
      optionId: id,
      label: displayNameOf(ctx.state, id),
      ref: { kind: "card", instanceId: id } as const,
    })),
    minSelections: 1,
    maxSelections: 1,
  });
  return ctx.state.pendingChoice !== null;
}

/** The answer to a `chooseRankedTie` choice: the picked card holds the modifier, chosen, while it stays tied. */
export function applyRankedPick(ctx: Ctx, key: string, picked: InstanceId): void {
  ctx.state = {
    ...ctx.state,
    rankedPicks: { ...ctx.state.rankedPicks, [key]: { instanceId: picked, chosen: true } },
  };
}

function samePicks(a: Readonly<Record<string, RankedPick>>, b: Readonly<Record<string, RankedPick>>): boolean {
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => a[key]?.instanceId === b[key]?.instanceId && a[key]?.chosen === b[key]?.chosen);
}
