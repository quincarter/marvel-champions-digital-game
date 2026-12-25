/** Defeat sweeps, player elimination, and villain/main scheme stage advancement. */

import { type Ctx, emit, moveCard, nextInstanceId, pushFrames, updateInstance, updatePlayer } from "../ctx.js";
import {
  ACCELERATION_COUNTER,
  discardTuckedUnder,
  discardWithLeavingHost,
  eliminationDiscardRedirected,
  inLeavingOrder,
  type LeavingLoss,
  endGame,
  endWhileInPlayOnNewTitle,
  applyToughness,
  leavePlay,
  leavePlayAtOnce,
  leavingCancelled,
  recordVillainLeftPlay,
  redirectEliminationDiscard,
  staysInPlayAtOnce,
  villainLeavingSnapshot,
  type VillainLeaving,
  setActiveVillain,
  updateMainSchemeState,
  waitsForHostStep,
} from "../effects.js";
import type { FrameId, InstanceId, PlayerId } from "../ids.js";
import { noteReplacedInPlay } from "../entered-since.js";
import { hasKeyword, isPermanent } from "../keywords.js";
import { rehostPermanentAttachment } from "./attach.js";
import {
  cardOf,
  characterProfile,
  discardZoneFor,
  encounterDeckOf,
  getInstance,
  getPlayer,
  isMinion,
  mainSchemeStageOf,
  mainSchemeStates,
  mainSchemeStateOf,
  mainSchemeValue,
  maxHitPoints,
  mustInstance,
  mustPlayer,
  mustVillain,
  playerOrder,
  undefeatedVillains,
  villainOf,
  villainStageCount,
  villainStageOf,
  areaOfCard,
  titleShowing,
} from "../query.js";
import { defeatHeldOff, leavingPlayLoses } from "../rules.js";
import { nextInt, shuffle } from "../rng.js";
import { cardsInPlay, isCaptiveAlly, isHeldMinion } from "../select.js";
import type { StackFrame } from "../stack.js";
import {
  NO_STATUSES,
  type GameState,
  type MainSchemeAdvancedBy,
  type MainSchemeState,
  type VillainState,
  type ZoneId,
} from "../state.js";
import { type DamageDefeatOffer, spillDefeatedKey, type TriggerEvent } from "../trigger-events.js";
import { defeatedTogetherDefeated, defeatedTogetherPending, defeatFrames } from "./defeated-together.js";
import { markEnemyAttacksUnderway } from "./eliminated-attack.js";
import { addFrameVars, base, eventFrame, gameAbilityFrames } from "./frames.js";
import { mainSchemeStageFrames } from "./main-scheme-side.js";
import {
  discardVillainCarried,
  flipMainSchemeStage,
  leaveAreaOnDefeat,
  leaveVillainRow,
  passActiveCounter,
} from "./game-areas.js";
import { attachmentHostCandidates, inciteFrames, revealNewFaceFrame } from "./reveal.js";
import { applyFirstPlayerControl } from "./state-checks.js";
import { heard } from "./triggers.js";
import { engagementFrame } from "./enter-play.js";
import { teamFirstPlayerOf, teamOf } from "../team.js";
import { teamEliminated } from "../competitive-outcome.js";
import { firstPlayerOfCard, nextClockwiseTeammate, setTeamFirstPlayer } from "../team-phases.js";

/** The cause every completion's advance records (`MainSchemeState.advancedBy`, docs/phase7-wave7.md §3.12). */
const BY_COMPLETION: MainSchemeAdvancedBy = { cause: "completed", sourceInstanceId: null };

/**
 * A completion's When Completed abilities are resolving and its advance is still queued, or the advance is waiting for
 * the "when this leaves play" interrupts of the old stage's attachments (`HostStep advanceMainScheme`).
 */
const advancePending = (state: GameState, schemeId: InstanceId): boolean =>
  state.stack.some(
    (frame) =>
      (frame.kind === "effects" &&
        frame.cursor === 0 &&
        frame.selfInstanceId === schemeId &&
        frame.effects[0]?.kind === "advanceMainScheme") ||
      (frame.kind === "event" &&
        frame.event.kind === "cardLeavesPlay" &&
        frame.event.leaving?.kind === "withHost" &&
        frame.event.leaving.step?.kind === "advanceMainScheme" &&
        frame.event.leaving.step.schemeId === schemeId),
  );

/** A "would be completed" event for this scheme is already on the stack (docs/phase7-wave4.md §3.4). */
const completingPending = (state: GameState, schemeId: InstanceId): boolean =>
  state.stack.some(
    (frame) =>
      frame.kind === "event" &&
      frame.event.kind === "mainSchemeCompleting" &&
      frame.event.schemeInstanceId === schemeId,
  );

/**
 * The stage a main scheme advances to by default: the next stage, when exactly one stage carries the next stage number.
 * `null` when there is none (the final stage) and `"alternatives"` when several do (The Once and Future Kang's four
 * stage 3 cards): the default "advance to the next stage" is undefined into a group of alternatives, so card text must
 * name the stage (docs/phase7-wave2.md §1.6). A scheme whose stages were shuffled (`MainSchemeState.stageOrder`,
 * docs/phase7-wave6.md §3.18) walks that order instead, so its same-numbered stages are "the next card in the main
 * scheme deck", one at a time, and never a group of alternatives.
 */
export function nextMainSchemeStage(state: GameState, scheme: MainSchemeState): number | "alternatives" | null {
  const card = state.cardPool[scheme.cardId];
  if (card?.type !== "main_scheme") return null;
  if (scheme.stageOrder) {
    const at = scheme.stageOrder.indexOf(scheme.stageIndex);
    if (at >= 0) return scheme.stageOrder[at + 1] ?? null;
  }
  const current = card.stages[scheme.stageIndex]?.stageNumber ?? 0;
  const later = card.stages
    .map((stage, index) => ({ stage, index }))
    .filter(({ stage, index }) => index > scheme.stageIndex && stage.stageNumber > current);
  const [first] = later;
  if (!first) return null;
  const group = later.filter(({ stage }) => stage.stageNumber === first.stage.stageNumber);
  return group.length > 1 ? "alternatives" : first.index;
}

// A stage in play beside the central one (Tower Defense, docs/phase7-wave4.md §3.2) completes like the central one:
// its final stage loses, any other advances. Only a separate game area's own stage is left to its card text.
function completionNextStage(state: GameState, scheme: MainSchemeState): number | "alternatives" | null {
  const shared =
    scheme.instanceId === state.mainScheme.instanceId ||
    (state.extraMainSchemes ?? []).some((extra) => extra.instanceId === scheme.instanceId);
  // #1192: a stage that leaves its next stage to card text completes as a group of alternatives does, never losing.
  if (shared && mainSchemeStageOf(state, scheme).completionToCardText === true) return "alternatives";
  return shared ? nextMainSchemeStage(state, scheme) : "alternatives";
}

// "If this stage is completed, the players lose the game." on a stage that is not the last (docs/phase7-wave3.md
// §3.37): its completion loses exactly as the final stage's does (RRG 1.8 "Main Scheme", p. 27), not advance.
function completionLoses(state: GameState, scheme: MainSchemeState, next: number | "alternatives" | null): boolean {
  return next === null || mainSchemeStageOf(state, scheme).completionLoses === true;
}

/** Whether completing this main scheme stage now would lose the game, rather than advance it or leave it to card text. */
export function mainSchemeCompletionLoses(state: GameState, schemeId: InstanceId): boolean {
  const scheme = mainSchemeStateOf(state, schemeId);
  return !!scheme && completionLoses(state, scheme, completionNextStage(state, scheme));
}

/** Checks every main scheme in play (central, then each area's) for completion. */
export function checkMainSchemeCompletion(ctx: Ctx): void {
  for (const scheme of mainSchemeStates(ctx.state)) {
    if (ctx.state.outcome) return;
    checkOneMainScheme(ctx, scheme.instanceId);
  }
}

/** The same check for one main scheme: its target threat fell to the threat on it (`checkSchemeTargetsFell`). */
export function checkOneMainScheme(ctx: Ctx, schemeId: InstanceId): void {
  const scheme = mainSchemeStateOf(ctx.state, schemeId);
  if (!scheme || scheme.completed || advancePending(ctx.state, schemeId) || completingPending(ctx.state, schemeId))
    return;
  const stage = mainSchemeStageOf(ctx.state, scheme);
  // RRG 1.8 "Dash (Value)" (p. 15): a dashed target threat "cannot be used", so the stage never completes by threat (The
  // Master of Time 2B; docs/phase7-wave2.md §3.4).
  if (stage.dashedValues?.includes("targetThreat")) return;
  const target = mainSchemeValue(ctx.state, "targetThreat", ctx.deps, scheme);
  if (mustInstance(ctx.state, schemeId).threat < target) return;
  // "When this stage would be completed, … instead" (docs/phase7-wave4.md §3.4): with an ability listening, the
  // completion is an event with an interrupt window, applied by `applyMainSchemeCompleting`. With none it happens here,
  // exactly as before.
  const completing: TriggerEvent = {
    kind: "mainSchemeCompleting",
    schemeInstanceId: schemeId,
    stageIndex: scheme.stageIndex,
  };
  if (heard(ctx.state, ctx.deps, completing)) {
    pushFrames(ctx, [eventFrame(ctx, completing)]);
    return;
  }
  completeMainScheme(ctx, schemeId);
}

/**
 * The apply step of `mainSchemeCompleting`: the stage is completed if it still would be — the same stage, not yet
 * completed, and still at or above its target threat (an interrupt that removed the threat "instead" has also cancelled
 * the event, and either way nothing completes). Returns whether it happened.
 */
export function applyMainSchemeCompleting(
  ctx: Ctx,
  event: Extract<TriggerEvent, { kind: "mainSchemeCompleting" }>,
): boolean {
  const scheme = mainSchemeStateOf(ctx.state, event.schemeInstanceId);
  if (!scheme || scheme.completed || scheme.stageIndex !== event.stageIndex || ctx.state.outcome) return false;
  const target = mainSchemeValue(ctx.state, "targetThreat", ctx.deps, scheme);
  if (mustInstance(ctx.state, event.schemeInstanceId).threat < target) return false;
  completeMainScheme(ctx, event.schemeInstanceId);
  return true;
}

/**
 * A main scheme stage is completed: by reaching its target threat, or by a card ability ("If all the players at this
 * stage are defeated, this stage is complete", `completeMainScheme`).
 *
 * - The central (or only) main scheme: its When Completed abilities resolve (RRG 1.8 "When Completed Abilities",
 *   p. 48), then its final stage loses the game (RRG 1.8 "Main Scheme") and any other stage advances.
 * - A separate game area's own stage never advances or loses: it is marked completed and `mainSchemeCompleted` is
 *   announced, for its "After this stage is complete" response (Kang's stage 3 cards; docs/phase7-wave2.md §3.1).
 * - A stage whose next stage is a group of alternatives is marked completed the same way: the card must say which.
 */
export function completeMainScheme(ctx: Ctx, schemeId: InstanceId): void {
  const scheme = mainSchemeStateOf(ctx.state, schemeId);
  if (!scheme || scheme.completed || ctx.state.outcome) return;
  const central = schemeId === ctx.state.mainScheme.instanceId;
  emit(ctx, {
    type: "mainSchemeCompleted",
    stageIndex: scheme.stageIndex,
    ...(central ? {} : { schemeInstanceId: schemeId }),
  });
  // Venom Goblin's main schemes turn to their environment face instead (docs/phase7-wave5.md §3.3).
  if (mainSchemeStageOf(ctx.state, scheme).onCompletion === "flipToOtherFace") {
    const frames = flipMainSchemeStage(ctx, schemeId, true, firstPlayerOfCard(ctx.state, schemeId));
    // Waiting for its attachments' "when this leaves play" interrupts; the flip, and its frames, come after (§4.1 Q32).
    if (frames === "waiting") return;
    if (frames !== false) {
      pushFrames(ctx, frames);
      return;
    }
  }
  const next = completionNextStage(ctx.state, scheme);
  if (next === null || completionLoses(ctx.state, scheme, next)) {
    updateMainSchemeState(ctx, schemeId, (s) => ({ ...s, completed: true }));
    // RRG 1.8 "When Completed Abilities" (p. 48): "When a main scheme is complete, all 'When Completed' abilities on
    // the card resolve", as a forced interrupt to the completion, so a losing stage's resolve before the loss ("When
    // Completed: Defeat Robert Kelly", The Injured Senator 2B; docs/phase7-wave6.md §3.75). The loss waits beneath them.
    const beforeLoss = gameAbilityFrames(
      ctx,
      schemeId,
      ["whenCompleted"],
      null,
      undefined,
      firstPlayerOfCard(ctx.state, schemeId),
    );
    if (beforeLoss.length === 0) {
      // Competitive: the final stage completed is the loss of the team in its area, the other team's win condition; the
      // game ends only per MC56 p. 17 (`endGame` records it). MC56 pp. 16-17, 20 (scenario rules override RRG per Golden
      // Rule, RRG p. 4).
      endGame(ctx, { result: "loss", reason: "mainSchemeCompleted" }, { instanceId: schemeId });
      return;
    }
    pushFrames(ctx, [
      ...beforeLoss,
      {
        ...base(ctx),
        kind: "effects",
        effects: [{ kind: "endGame", result: "loss" }],
        cursor: 0,
        bindings: {},
        vars: {},
        scopedPlayerId: null,
        selfInstanceId: schemeId,
        controllerId: null,
        event: null,
        eventFrameId: null,
      },
    ]);
    return;
  }
  if (next === "alternatives") {
    updateMainSchemeState(ctx, schemeId, (s) => ({ ...s, completed: true }));
    pushFrames(ctx, [
      ...gameAbilityFrames(ctx, schemeId, ["whenCompleted"], null, undefined, firstPlayerOfCard(ctx.state, schemeId)),
      eventFrame(ctx, { kind: "mainSchemeCompleted", schemeInstanceId: schemeId, stageIndex: scheme.stageIndex }),
    ]);
    return;
  }
  // RRG 1.8 "When Completed Abilities" (p. 48): a forced interrupt to the completion, so they resolve before the advance.
  const whenCompleted = gameAbilityFrames(
    ctx,
    schemeId,
    ["whenCompleted"],
    null,
    undefined,
    firstPlayerOfCard(ctx.state, schemeId),
  );
  if (whenCompleted.length === 0) {
    advanceMainScheme(ctx, schemeId, next, BY_COMPLETION);
    return;
  }
  pushFrames(ctx, [
    ...whenCompleted,
    {
      ...base(ctx),
      kind: "effects",
      effects: [{ kind: "advanceMainScheme", completion: true }],
      cursor: 0,
      bindings: {},
      vars: {},
      scopedPlayerId: null,
      selfInstanceId: schemeId,
      controllerId: null,
      event: null,
      eventFrameId: null,
    },
  ]);
}

/**
 * `EffectSpec advanceMainScheme`: the scheme's next stage if there is exactly one, or the stage `to` names ("Advance
 * the main scheme to stage 2", "advance to stage 4A"; docs/phase7-wave2.md §3.4). Nothing happens on the final stage,
 * into an unnamed group of alternatives, or to a stage already spent. `by` is what the new stage records as having
 * advanced it: the card whose ability this is, or the completion the engine is finishing (docs/phase7-wave7.md §3.12).
 */
export function advanceMainSchemeStage(
  ctx: Ctx,
  schemeId: InstanceId = ctx.state.mainScheme.instanceId,
  to?: { readonly stageNumber: number; readonly name?: string },
  by: MainSchemeAdvancedBy | "completion" = { cause: "cardEffect", sourceInstanceId: null },
): void {
  const scheme = mainSchemeStateOf(ctx.state, schemeId);
  if (ctx.state.outcome || !scheme) return;
  let nextIndex: number | null = null;
  if (to) {
    const card = ctx.state.cardPool[scheme.cardId];
    const matches =
      card?.type === "main_scheme"
        ? card.stages
            .map((stage, index) => ({ stage, index }))
            .filter(
              ({ stage, index }) =>
                stage.stageNumber === to.stageNumber &&
                (to.name === undefined || stage.name === to.name) &&
                !ctx.state.spentMainSchemeStages.includes(index),
            )
        : [];
    nextIndex = matches.length === 1 ? (matches[0]?.index ?? null) : null;
  } else {
    const next = nextMainSchemeStage(ctx.state, scheme);
    nextIndex = typeof next === "number" ? next : null;
  }
  if (nextIndex === null) return;
  advanceMainScheme(ctx, schemeId, nextIndex, by === "completion" ? BY_COMPLETION : by);
}

/**
 * `EffectSpec shuffleMainSchemeStages` (docs/phase7-wave6.md §3.18): the stages at `fromStageIndex` and after, less the
 * current one and any already spent, in a seeded random order behind the current stage and the earlier printed ones.
 * With `stageNumber` (docs/phase7-wave7.md §3.28) only that number's group is shuffled, in place.
 */
export function shuffleMainSchemeStages(
  ctx: Ctx,
  schemeId: InstanceId,
  fromStageIndex: number,
  stageNumber?: number,
): void {
  const scheme = mainSchemeStateOf(ctx.state, schemeId);
  const card = scheme ? ctx.state.cardPool[scheme.cardId] : undefined;
  if (!scheme || card?.type !== "main_scheme") return;
  const from = Math.max(0, Math.trunc(fromStageIndex));
  // The stages in its deck, in printed order: every stage, or those of an order it already has (chosen at setup,
  // docs/phase7-wave10.md §3.2, or an earlier shuffle's). A stage outside that order is not shuffled back in.
  const indexes = card.stages.flatMap((_, index) => (scheme.stageOrder?.includes(index) === false ? [] : [index]));
  const current = scheme.stageIndex;
  const unspent = (index: number): boolean => !ctx.state.spentMainSchemeStages.includes(index);
  let stageOrder: readonly number[];
  if (stageNumber === undefined) {
    const ahead = indexes.filter((index) => index < from && index !== current);
    const pool = indexes.filter((index) => index >= from && index !== current && unspent(index));
    const [shuffled, rng] = shuffle(pool, ctx.state.rng);
    // The current stage sits after the printed stages before it, so `nextMainSchemeStage` reads forward from it.
    const order = [...ahead.filter((index) => index < current), current, ...ahead.filter((index) => index > current)];
    stageOrder = [...order, ...shuffled];
    ctx.state = { ...ctx.state, rng };
  } else {
    const inGroup = (index: number): boolean =>
      index >= from && index !== current && unspent(index) && card.stages[index]?.stageNumber === stageNumber;
    // The order so far (an earlier shuffle's, else the printed one), without the spent stages. The group's members
    // trade places among themselves; a later stage number stays behind them.
    const kept = (scheme.stageOrder ?? indexes).filter((index) => index === current || unspent(index));
    const firstSlot = kept.findIndex(inGroup);
    // A current stage of the same number is one of the alternatives already showing: the rest come after it.
    const standing =
      card.stages[current]?.stageNumber === stageNumber && firstSlot >= 0 && kept.indexOf(current) > firstSlot
        ? [...kept.slice(0, firstSlot), current, ...kept.slice(firstSlot).filter((index) => index !== current)]
        : kept;
    const [shuffled, rng] = shuffle(standing.filter(inGroup), ctx.state.rng);
    let next = 0;
    stageOrder = standing.map((index) => (inGroup(index) ? (shuffled[next++] as number) : index));
    ctx.state = { ...ctx.state, rng };
  }
  updateMainSchemeState(ctx, schemeId, (s) => ({ ...s, stageOrder }));
  emit(ctx, { type: "mainSchemeStagesShuffled", schemeInstanceId: schemeId, order: stageOrder });
}

/**
 * `EffectSpec removeMainSchemeStages` (docs/phase7-wave7.md §3.28): up to `count` stages with `stageNumber`, neither
 * spent nor the scheme's current one, picked one at a time with the seeded RNG. Each is marked spent, dropped from the
 * scheme's `stageOrder` and logged; the scheme in play is untouched. Returns how many were removed.
 */
export function removeMainSchemeStages(ctx: Ctx, schemeId: InstanceId, stageNumber: number, count: number): number {
  const scheme = mainSchemeStateOf(ctx.state, schemeId);
  const card = scheme ? ctx.state.cardPool[scheme.cardId] : undefined;
  if (!scheme || card?.type !== "main_scheme") return 0;
  let removed = 0;
  for (let n = Math.max(0, Math.trunc(count)); n > 0; n--) {
    const pool = card.stages.flatMap((stage, index) =>
      stage.stageNumber === stageNumber &&
      index !== scheme.stageIndex &&
      !ctx.state.spentMainSchemeStages.includes(index)
        ? [index]
        : [],
    );
    if (pool.length === 0) break;
    const [pick, rng] = nextInt(ctx.state.rng, pool.length);
    const stageIndex = pool[pick] as number;
    ctx.state = { ...ctx.state, rng, spentMainSchemeStages: [...ctx.state.spentMainSchemeStages, stageIndex] };
    updateMainSchemeState(ctx, schemeId, (s) =>
      s.stageOrder ? { ...s, stageOrder: s.stageOrder.filter((index) => index !== stageIndex) } : s,
    );
    // The scheme itself stays in play, so the event names no instance: only the stage that left its deck.
    emit(ctx, { type: "mainSchemeStageRemoved", schemeInstanceId: null, stageIndex });
    removed++;
  }
  return removed;
}

/**
 * `EffectSpec addMainSchemeStageToVictoryDisplay` (docs/phase7-wave6.md §3.19): the scheme's current stage goes to the
 * victory display as a new out-of-play instance of the main scheme card fixed at that stage, and the stage is spent. The
 * scheme in play stays where it is; the advance that follows (card text, or the completion's) moves it on.
 */
export function addMainSchemeStageToVictoryDisplay(ctx: Ctx, schemeId: InstanceId): void {
  const scheme = mainSchemeStateOf(ctx.state, schemeId);
  if (!scheme || ctx.state.cardPool[scheme.cardId]?.type !== "main_scheme") return;
  const { cardId, stageIndex } = scheme;
  const already = ctx.state.victoryDisplay.some((id) => {
    const instance = ctx.state.instances[id];
    return instance?.cardId === cardId && instance.mainSchemeStageIndex === stageIndex;
  });
  if (already) return;
  const id = nextInstanceId(ctx);
  ctx.state = {
    ...ctx.state,
    instances: {
      ...ctx.state.instances,
      [id]: {
        instanceId: id,
        cardId,
        ownerId: null,
        controllerId: null,
        home: { kind: "activeEncounterDeck" },
        faceup: true,
        exhausted: false,
        damage: 0,
        threat: 0,
        statuses: NO_STATUSES,
        counters: {},
        attachedTo: null,
        attachments: [],
        boostCards: [],
        tucked: [],
        facedownAs: null,
        engagedWith: null,
        flipped: false,
        mainSchemeStageIndex: stageIndex,
      },
    },
    victoryDisplay: [...ctx.state.victoryDisplay, id],
    spentMainSchemeStages: ctx.state.spentMainSchemeStages.includes(stageIndex)
      ? ctx.state.spentMainSchemeStages
      : [...ctx.state.spentMainSchemeStages, stageIndex],
  };
  emit(ctx, { type: "mainSchemeStageToVictoryDisplay", schemeInstanceId: schemeId, stageIndex, instanceId: id });
}

/**
 * RRG 1.8 "Main Scheme" (p. 27), when the main scheme deck advances: "1. Remove the top main scheme card from the
 * game. Return all tokens (except acceleration tokens) that were on that card to the token pool and discard each card
 * attached to it." "All-purpose counters are considered tokens for all game purposes" ("All-Purpose Counter", p. 6).
 * So excess threat does not carry over and neither does a counter of any type (magnet, test, power, knock) or a damage
 * token; acceleration tokens do, wherever the scheme keeps them (`MainSchemeState.accelerationTokens`, or its
 * `acceleration` counter for a scheme beside the central one). Each counter type returned is logged as a
 * `counterRemoved` with `returnedOnAdvance`; it is not a removal a card made, so nothing answers it.
 *
 * "Discard each card attached to it": the old stage is removed from the game, so each card attached to it leaves play
 * as an attachment whose host leaves does (`discardWithLeavingHost`: an encounter card to the encounter discard pile, a
 * player card to its owner's; a permanent or "cannot leave play" player card is unattached in play, RRG 1.8 "Attach
 * To", p. 8). This is step 1, before the new stage's A side is revealed. Their "when this leaves play" interrupts
 * resolve first, with the old stage and its tokens still in place (`waitsForHostStep`; docs/phase7-wave5.md §4.1 Q32),
 * and the advance then runs from the stack (`runHostStep`).
 *
 * The new stage's A side is revealed first (its "When Revealed" resolves), then
 * the B side (its own "When Revealed", if any), then the B side's starting
 * threat is placed. `advancedBy` replaces the scheme's last cause before any of that resolves, so the new stage's When
 * Revealed reads this advance's (docs/phase7-wave7.md §3.12), and is copied onto the log event and the trigger event.
 */
export function advanceMainScheme(
  ctx: Ctx,
  schemeId: InstanceId,
  nextIndex: number,
  advancedBy: MainSchemeAdvancedBy,
): void {
  const leaving = mainSchemeStateOf(ctx.state, schemeId);
  if (!leaving) return;
  if (waitsForHostStep(ctx, [schemeId], { kind: "advanceMainScheme", schemeId, nextIndex, advancedBy })) return;
  for (const attachment of inLeavingOrder(ctx.state, mustInstance(ctx.state, schemeId).attachments))
    discardWithLeavingHost(ctx, attachment);
  updateMainSchemeState(ctx, schemeId, (s) => ({
    ...s,
    stageIndex: nextIndex,
    completed: false,
    advancedBy,
    faceupSide: "A",
  }));
  // Step 1 removed the old card from the game; the new top card, out of play until now (RRG 1.8 "In Play and Out of
  // Play", p. 23), is the scheme in its place under the same instance id. It entered play now: it answers neither a
  // condition already occurred nor a procedure under way against the old stage (a thwart of it; `entered-since.ts`).
  // A turn from A to B (`mainSchemeTurnsToB`) is the same card in play, and is not this.
  ctx.state = noteReplacedInPlay(ctx.state, schemeId);
  if (!mainSchemeStateOf(ctx.state, schemeId)) return;
  const central = schemeId === ctx.state.mainScheme.instanceId;
  const which = central ? {} : { schemeInstanceId: schemeId };
  const returned = Object.entries(mustInstance(ctx.state, schemeId).counters).filter(
    ([type, amount]) => type !== ACCELERATION_COUNTER && amount > 0,
  );
  updateInstance(ctx, schemeId, (i) => ({
    ...i,
    threat: 0,
    damage: 0,
    counters: ACCELERATION_COUNTER in i.counters ? { [ACCELERATION_COUNTER]: i.counters[ACCELERATION_COUNTER]! } : {},
  }));
  for (const [counterType, amount] of returned) {
    emit(ctx, { type: "counterRemoved", instanceId: schemeId, counterType, amount, returnedOnAdvance: true });
  }
  const from = leaving.stageIndex === nextIndex - 1 ? {} : { fromStageIndex: leaving.stageIndex };
  emit(ctx, { type: "mainSchemeAdvanced", stageIndex: nextIndex, ...from, ...which, advancedBy });
  pushFrames(ctx, [
    // Step 3's starting threat is placed by the turn to the B side, before that side's When Revealed (RRG 1.8 "Main
    // Scheme", p. 27; #1012).
    ...mainSchemeStageFrames(ctx, schemeId, "whenRevealed", ["whenRevealed"], firstPlayerOfCard(ctx.state, schemeId), {
      placeStartingThreat: true,
    }),
    // Its own incite, printed or granted ("Each other encounter card gains incite 1"), on the new stage itself, with
    // its When Revealed abilities (docs/phase7-wave6.md §3.65, §4 Q37). No other reveal step: a main scheme advance
    // is not a reveal frame (§4.1 Q36 makes only a villain's new face one).
    ...inciteFrames(ctx, schemeId, schemeId),
    eventFrame(ctx, { kind: "mainSchemeAdvanced", stageIndex: nextIndex, ...which, advancedBy }),
  ]);
}

/** The damage that triggered a defeat sweep, so that character's defeat can carry attack context. */
export interface DefeatHint {
  readonly targetId: InstanceId;
  readonly parentFrameId: FrameId | null;
  readonly overkill: Extract<TriggerEvent, { kind: "characterDefeated" }>["overkill"];
  /** The controller of the damage's source ("after you defeat a minion"). */
  readonly defeatedByPlayerId?: PlayerId | null;
  /** The damage's source card itself ("after *Wasp* — or an event you play — defeats a minion"). */
  readonly sourceInstanceId?: InstanceId | null;
  /** The damage was attack damage: "defeated by an enemy attack" (Regroup; docs/phase7-wave3.md §3.45). */
  readonly fromAttack?: boolean;
  /** The damage event's own frame: its `defeated` result, so `dealDamage`'s `<bind>.defeated` reads it (§3.54). */
  readonly reportFrameId?: FrameId | null;
  /** The attack an overkill spill belongs to, when the damage is that spill (`spillDefeatedKey`). */
  readonly spilledFromFrameId?: FrameId | null;
  /** The damage's excess over remaining hit points (`excessDamageOf`), carried onto the defeat (§4.1 Q68). */
  readonly excessDamage?: number;
  /** The damage was an ally's consequential damage (`dealDamage.consequential`), carried onto the defeat. */
  readonly consequential?: boolean;
  /** The damage's replacement for the defeat it causes (`TriggerEvent dealDamage.ifWouldDefeat`, #1221). */
  readonly ifWouldDefeat?: DamageDefeatOffer;
}

/**
 * A defeat of this card is already under way: its event is on the stack, or it has been defeated and is waiting to leave
 * play after its When Defeated abilities (RRG 1.8 p. 48). A When Defeated that deals damage ("When Defeated: deal 1
 * damage to the engaged player's identity") sweeps again while the defeated card is still in play at zero remaining hit
 * points, and it must not be defeated a second time.
 */
export const defeatPending = (state: GameState, id: InstanceId): boolean =>
  state.stack.some(
    (f) =>
      (f.kind === "event" &&
        f.event.kind === "characterDefeated" &&
        f.event.instanceId === id &&
        (f.stage === "interrupts" || f.stage === "apply")) ||
      (f.kind === "effects" && f.defeatedLeaving === id) ||
      // One of several defeated together, waiting for the others' interrupts, the When Defeated abilities or its leave
      // window (docs/phase7-wave5.md §4.1 Q49).
      defeatedTogetherPending(f, id),
  );

/**
 * A card already defeated and only waiting to leave play after its When Defeated abilities (RRG 1.8 "When Defeated
 * Abilities", p. 48), alone or with others defeated together. It is still in a zone in play, but an effect looking for
 * cards in play does not see it: FAQ "Fabian Cortez (#159)" (RRG 1.8 p. 64), the minion his When Defeated puts into
 * play does not find him, because "he is discarded immediately upon the other minion entering play".
 */
export const defeatedAwaitingLeave = (state: GameState, id: InstanceId): boolean =>
  state.stack.some((f) => (f.kind === "effects" && f.defeatedLeaving === id) || defeatedTogetherPending(f, id));

/**
 * A card that has been defeated and is still in play while its When Defeated abilities resolve (RRG 1.8 "When Defeated
 * Abilities", p. 48: "A defeated card leaves play after its 'When Defeated' ability is resolved"). RRG 1.8 "Defeat"
 * (p. 15) makes defeat one occurrence that ends with the card discarded, and "all 'When Defeated' abilities on the card
 * resolve" once for it (p. 48), so until it leaves:
 *
 * - it cannot be defeated again, by zero hit points (`defeatPending`) or by an effect that says "defeat"
 *   (`beginDefeat`, `EffectSpec defeat`), and so its When Defeated abilities do not trigger a second time;
 * - it is not a valid target for an ability whose only effect on it is to defeat it (RRG 1.8 "Target", p. 42: valid "if
 *   any part of that ability can affect that target"; `resolve/target-validity.ts`), its own When Defeated included
 *   ("When Defeated: Defeat a non-[ELITE] minion" does not offer the minion it is printed on).
 *
 * Where the RRG is silent it stays a card in play: it can still be chosen for and take damage, status cards and
 * counters. Narrower than `defeatedAwaitingLeave`, which also covers one of several whose defeat is still imminent.
 */
export const alreadyDefeated = (state: GameState, id: InstanceId): boolean =>
  state.stack.some((f) => (f.kind === "effects" && f.defeatedLeaving === id) || defeatedTogetherDefeated(f, id));

/** Whether any card is `alreadyDefeated` right now (the cheap gate `targetsCanBeInvalid` asks). */
export const anyAlreadyDefeated = (state: GameState): boolean =>
  state.stack.some(
    (f) =>
      f.kind === "effects" &&
      (f.defeatedLeaving !== undefined ||
        f.effects.some((e) => e.kind === "defeatedTogether" && e.stage !== "apply" && e.stage !== "responses")),
  );

/**
 * A defeat at zero or fewer remaining hit points did not happen because a "cannot be defeated" rule covers the
 * character, or because it "is considered to have at least 1 hit point" (`consideredRemainingHp`,
 * docs/phase7-wave8.md §3.10): RRG 1.8 "Hit Points" and "Defeat" (p. 15) defeat a character with "zero or fewer remaining hit points",
 * and "'Cannot'" (p. 11) is absolute while the rule lasts, so the character stays in play, still takes damage and can
 * still be healed. It is recorded (`GameState.heldAtZero`) so the rule ending defeats it at once
 * (`checkDefeatProtectionEnded`, docs/phase7-wave7.md §4.1 Q21).
 */
export function holdAtZero(ctx: Ctx, id: InstanceId): void {
  const held = ctx.state.heldAtZero ?? [];
  if (!held.includes(id)) ctx.state = { ...ctx.state, heldAtZero: [...held, id] };
}

/**
 * Sweeps every character in play for zero remaining hit points, in a fixed order. `hints` say what dealt the damage to
 * each character that took some: one for a single damage event, one per member for a simultaneous damage group.
 */
export function checkDefeats(ctx: Ctx, hints?: DefeatHint | readonly DefeatHint[]): void {
  if (ctx.state.outcome) return;
  const all: readonly DefeatHint[] = hints === undefined ? [] : "targetId" in hints ? [hints] : hints;
  const hintFor = (id: InstanceId): DefeatHint | undefined => all.find((candidate) => candidate.targetId === id);

  // Villains first, in printed order: a villain stage falls the moment its dial reaches zero.
  const activeChoices: StackFrame[] = [];
  // "When Collector would be defeated, … flip this card instead" (docs/phase7-wave3.md §3.1): a villain's defeat is an
  // event with an interrupt window when an ability could react to it, the way an identity's already is below. It
  // applies through `applyDefeat`, which re-checks the dial, so a flip to an ∞ face or a reset dial replaces it. With
  // nothing listening the stage falls right here, exactly as it did before.
  const villainDefeats: StackFrame[] = [];
  // A villain and an identity defeated by the same sweep are defeated simultaneously, and if that eliminates the last
  // player the players lose: "there aren't any ties in Marvel Champions between the villain and the heroes, so if the
  // heroes don't win, they have lost" (FFG ruling, May 18, 2023, The Kraken's "each other character takes 1 damage";
  // docs/phase7-wave3.md §4 Q1). So while an identity falls in this sweep, the villain's defeat waits on the stack
  // until the eliminations below have applied: the last one ends the game as a loss, and otherwise the villain falls.
  const identityFalls = playerOrder(ctx.state).some((player) => identityAtZero(ctx, player.identity.instanceId));
  // Every villain's defeat is decided before any applies (docs/phase7-wave4.md §3.3). "Proxima Midnight cannot be
  // defeated while Corvus Glaive has any hit points remaining" and its mirror (Tower Defense, `mts` 21092–21097; the
  // Four Horsemen, `aoa` 45081–45084): with both at zero, both fall, because damage is dealt simultaneously (ruling, Jun
  // 2, 2026 (2) answer 1, on RRG 1.8 "Damage", p. 14). Applying one first would advance it to a fresh stage whose hit
  // points then protect the other.
  const falling = undefeatedVillains(ctx.state).filter(({ instanceId }) => {
    const villainProfile = characterProfile(ctx.state, instanceId, ctx.deps);
    const villain = getInstance(ctx.state, instanceId);
    if (!villainProfile || !villain || villain.damage < villainProfile.maxHp) return false;
    if (defeatHeldOff(ctx.state, ctx.deps, instanceId)) {
      holdAtZero(ctx, instanceId);
      return false;
    }
    return !defeatPending(ctx.state, instanceId);
  });
  const together = falling.length > 1;
  for (const { instanceId } of falling) {
    const hint = hintFor(instanceId);
    const defeat: TriggerEvent = {
      kind: "characterDefeated",
      instanceId,
      // The stage that falls, for "after [this villain] (II) is defeated": its next stage shows by the response window.
      villainStageNumber: villainStageOf(ctx.state, instanceId).stageNumber,
      ...(hint
        ? {
            parentFrameId: hint.parentFrameId,
            ...(hint.defeatedByPlayerId ? { defeatedByPlayerId: hint.defeatedByPlayerId } : {}),
            ...(hint.sourceInstanceId ? { sourceInstanceId: hint.sourceInstanceId } : {}),
            ...(hint.fromAttack ? { fromAttack: true as const } : {}),
            ...(hint.reportFrameId ? { reportFrameId: hint.reportFrameId } : {}),
            ...(hint.spilledFromFrameId ? { spilledFromFrameId: hint.spilledFromFrameId } : {}),
            ...(hint.excessDamage ? { excessDamage: hint.excessDamage } : {}),
            ...(hint.consequential ? { consequential: true as const } : {}),
            ...(hint.ifWouldDefeat ? { ifWouldDefeat: hint.ifWouldDefeat } : {}),
          }
        : {}),
      ...(together ? { protectionChecked: true as const } : {}),
    };
    // An interrupt hearing an attachment that leaves play with the villain does not join the defeat's window: the
    // attachment leaves at the villain's leave step, after its When Defeated abilities, and its "when this leaves
    // play" interrupts wait for that step (`villainLeavesAfterDefeat`; RRG 1.8 pp. 8, 48; §4.1 Q32 of wave 5).
    if (identityFalls || together || heard(ctx.state, ctx.deps, defeat)) {
      villainDefeats.push(eventFrame(ctx, defeat));
      continue;
    }
    const choice = defeatVillainStage(ctx, instanceId);
    if (ctx.state.outcome) return;
    if (choice) activeChoices.push(choice);
  }

  // One batch for the whole sweep, in sweep order. Each defeat is an event with
  // an interrupt window; the card leaves play when it applies (see applyDefeat).
  const defeats: Extract<TriggerEvent, { kind: "characterDefeated" }>[] = [];
  // Each player's play area in player order, then each ally attached to a card that no player controls (Robert Kelly
  // on Find the Senator, docs/phase7-wave6.md §3.75): it is an ally in play, defeated at zero hit points like any
  // other (RRG 1.8 "Ally", p. 7). Leaving play detaches it from its host (`leavePlay`). A minion attached to a card is
  // in neither list: it "cannot be defeated again" (FAQ "Malice (#199)", p. 64; `isAttachedMinion`, `beginDefeat`).
  const captives = cardsInPlay(ctx.state).filter((id) => isCaptiveAlly(ctx.state, id));
  // …then each in-play scenario area's cards: allies and minions no player controls or is engaged with, defeated at
  // zero hit points like any character in play (MC45 p. 5: "in play"; docs/phase7-wave8.md §3.33).
  const inScenarioAreas = Object.values(ctx.state.scenarioPlayAreas ?? {}).map((area) => area.cards);
  // …then each minion an environment holds, which is defeated as any minion in play (`isHeldMinion`, MC50 p. 15;
  // docs/phase7-wave9.md §3.21).
  const held = cardsInPlay(ctx.state).filter((id) => isHeldMinion(ctx.state, id));
  for (const ids of [...playerOrder(ctx.state).map((player) => player.playArea), captives, ...inScenarioAreas, held]) {
    for (const id of [...ids]) {
      const profile = characterProfile(ctx.state, id, ctx.deps);
      const instance = getInstance(ctx.state, id);
      if (!profile || !instance) continue;
      if (profile.kind !== "ally" && profile.kind !== "minion") continue;
      if (instance.damage < profile.maxHp) continue;
      if (isPermanent(ctx.state, id, ctx.deps)) continue;
      if (defeatHeldOff(ctx.state, ctx.deps, id)) {
        holdAtZero(ctx, id);
        continue;
      }
      if (defeatPending(ctx.state, id)) continue;
      const hint = hintFor(id);
      const context = hint
        ? {
            parentFrameId: hint.parentFrameId,
            ...(hint.overkill ? { overkill: hint.overkill } : {}),
            ...(hint.defeatedByPlayerId ? { defeatedByPlayerId: hint.defeatedByPlayerId } : {}),
            ...(hint.sourceInstanceId ? { sourceInstanceId: hint.sourceInstanceId } : {}),
            ...(hint.fromAttack ? { fromAttack: true as const } : {}),
            ...(hint.reportFrameId ? { reportFrameId: hint.reportFrameId } : {}),
            ...(hint.spilledFromFrameId ? { spilledFromFrameId: hint.spilledFromFrameId } : {}),
            ...(hint.excessDamage ? { excessDamage: hint.excessDamage } : {}),
            ...(hint.consequential ? { consequential: true as const } : {}),
            ...(hint.ifWouldDefeat ? { ifWouldDefeat: hint.ifWouldDefeat } : {}),
          }
        : {};
      defeats.push({ kind: "characterDefeated", instanceId: id, ...context });
    }
  }
  // The allies and minions this sweep defeats are defeated together: one interrupt window, then every When Defeated,
  // then one leave window, then one response window (docs/phase7-wave5.md §4.1 Q49, `defeatedTogether`).
  pushFrames(ctx, defeatFrames(ctx, defeats));
  // Choosing who holds the active counter next resolves before anything else queued by this sweep, so no effect
  // can read "the villain" while the counter still sits on a defeated one.
  pushFrames(ctx, activeChoices);
  // A villain's defeat event resolves before the minions' and allies', keeping the sweep's villains-first order.
  pushFrames(ctx, villainDefeats);

  for (const player of playerOrder(ctx.state)) {
    const identityId = player.identity.instanceId;
    if (!identityAtZero(ctx, identityId)) {
      if (atZero(ctx, identityId)) holdAtZero(ctx, identityId);
      continue;
    }
    // "When [your hero] would be defeated, … instead" (Captain America's Helmet) needs an interrupt window, so the
    // defeat goes on the stack as an event when an ability could react to it and the player is eliminated when it
    // applies. With nothing listening the elimination happens right here, exactly as it did before.
    // The same hint the ally/minion and villain paths above thread through (`fromAttack`/`sourceInstanceId`/
    // `defeatedByPlayerId`, docs/phase7-wave3.md §3.45): an identity's own defeat previously carried none of it, so
    // "defeated by an enemy attack" could never distinguish an identity killed by a villain's attack from one
    // killed by, say, a treachery's own damage (`ron` 90002's own docblock, `wave3/ron/kree-fanatic.ts`).
    const hint = hintFor(identityId);
    const defeat: TriggerEvent = {
      kind: "characterDefeated",
      instanceId: identityId,
      ...(hint
        ? {
            parentFrameId: hint.parentFrameId,
            ...(hint.defeatedByPlayerId ? { defeatedByPlayerId: hint.defeatedByPlayerId } : {}),
            ...(hint.sourceInstanceId ? { sourceInstanceId: hint.sourceInstanceId } : {}),
            ...(hint.fromAttack ? { fromAttack: true as const } : {}),
            ...(hint.reportFrameId ? { reportFrameId: hint.reportFrameId } : {}),
            ...(hint.spilledFromFrameId ? { spilledFromFrameId: hint.spilledFromFrameId } : {}),
            ...(hint.excessDamage ? { excessDamage: hint.excessDamage } : {}),
            ...(hint.consequential ? { consequential: true as const } : {}),
            ...(hint.ifWouldDefeat ? { ifWouldDefeat: hint.ifWouldDefeat } : {}),
          }
        : {}),
    };
    if (!defeatPending(ctx.state, identityId) && heard(ctx.state, ctx.deps, defeat)) {
      pushFrames(ctx, [eventFrame(ctx, defeat)]);
      continue;
    }
    recordIdentityDefeat(ctx, identityId, hint?.parentFrameId, hint?.reportFrameId, hint?.spilledFromFrameId, hint);
    eliminatePlayer(ctx, player.playerId);
    if (ctx.state.outcome) return;
  }
}

/**
 * An identity is defeated (RRG 1.8 "Defeat", p. 15: a character with zero or fewer remaining hit points "is defeated";
 * "Character", p. 12: identities are characters), recorded as an ally's or minion's defeat is before its player is
 * eliminated ("Player Elimination", p. 34): the log line, and `defeated` on the damage that did it (`parentFrameId`)
 * and on the attack that damage belongs to (`reportFrameId`), so "after [enemy] attacks and defeats a character"
 * answers a hero's defeat in a game that goes on. `cause` is the sweep's hint or the defeat event, and only the log
 * reads it: the defeat's card and whether it was an attack's.
 */
export function recordIdentityDefeat(
  ctx: Ctx,
  identityId: InstanceId,
  parentFrameId: FrameId | null | undefined,
  reportFrameId: FrameId | null | undefined,
  spilledFromFrameId: FrameId | null | undefined,
  cause: { readonly sourceInstanceId?: InstanceId | null; readonly fromAttack?: boolean } | undefined,
): void {
  const instance = getInstance(ctx.state, identityId);
  if (!instance) return;
  const source = cause?.sourceInstanceId;
  const sourceRole = !source
    ? undefined
    : villainOf(ctx.state, source)
      ? ("villain" as const)
      : isMinion(ctx.state, source)
        ? ("minion" as const)
        : undefined;
  emit(ctx, {
    type: "characterDefeated",
    instanceId: identityId,
    cardId: instance.cardId,
    ...(source ? { sourceInstanceId: source } : {}),
    ...(cause?.fromAttack ? { fromAttack: true as const } : {}),
    ...(sourceRole ? { sourceRole } : {}),
  });
  addFrameVars(ctx, parentFrameId, { defeated: 1 });
  if (reportFrameId && reportFrameId !== parentFrameId) addFrameVars(ctx, reportFrameId, { defeated: 1 });
  addFrameVars(ctx, spilledFromFrameId, { [spillDefeatedKey(identityId)]: 1 });
}

/** An identity at zero remaining hit points that can be defeated: the sweep defeats it. */
function identityAtZero(ctx: Ctx, identityId: InstanceId): boolean {
  return atZero(ctx, identityId) && !defeatHeldOff(ctx.state, ctx.deps, identityId);
}

/**
 * A character in play whose dial reads zero or fewer remaining hit points. The true dial: whether a
 * `consideredRemainingHp` floor then keeps it from being defeated is `defeatHeldOff`'s question.
 */
export function atZero(ctx: Ctx, id: InstanceId): boolean {
  const profile = characterProfile(ctx.state, id, ctx.deps);
  const instance = getInstance(ctx.state, id);
  return !!profile && !!instance && instance.damage >= profile.maxHp;
}

const updateVillain = (ctx: Ctx, id: InstanceId, update: (villain: VillainState) => VillainState): void => {
  ctx.state = {
    ...ctx.state,
    villains: ctx.state.villains.map((villain) => (villain.instanceId === id ? update(villain) : villain)),
  };
};

/**
 * RRG 1.8 "Villain Defeat" (p. 47), for one villain: the next stage is revealed, or after the last stage this
 * villain is defeated. The game is won when every villain is (The Wrecking Crew insert: "If the players defeat all
 * 4 villains, they win the game!"). Returns the frame that chooses the next active villain, when one is needed.
 */
export function defeatVillainStage(ctx: Ctx, villainId: InstanceId, ignoreWhenDefeated = false): StackFrame | null {
  const villain = mustVillain(ctx.state, villainId);
  const nextIndex = villain.stageIndex + 1;
  // The defeated stage's own "When Defeated" (Kang (I): "Advance the main scheme to stage 2 at the end of the phase";
  // Kang (III): "The players win the game."), read before the stage changes. Resolved after this defeat's bookkeeping.
  // None when the defeating effect ignores them (`EffectSpec defeat` `ignoreWhenDefeated`; RRG 1.8 "Ignore", p. 23).
  const whenDefeated = ignoreWhenDefeated
    ? []
    : gameAbilityFrames(
        ctx,
        villainId,
        ["whenDefeated"],
        null,
        villainStageOf(ctx.state, villainId).abilities,
        ctx.state.firstPlayerId,
      );
  if (nextIndex > villain.lastStageIndex || nextIndex >= villainStageCount(ctx.state, villainId)) {
    // RRG 1.8 "Victory X" (p. 46): a defeated character with the keyword is placed in the victory display — here the
    // villain's last stage card (Loki I, `mts` 21160–21164; the Brotherhood of Mutants, `mut_gen` 32121–32124;
    // docs/phase7-wave4.md §3.7). A defeated villain is out of play either way.
    const toVictoryDisplay = hasKeyword(ctx.state, villainId, "victory", ctx.deps);
    // Competitive: the leader's defeat is the win condition of the team whose area holds it (MC56 p. 17; N3 per owner
    // decision 2026-11-20, a leader-versus-leader attack included). Defeated during its opponents' hero phase it does
    // not leave play (p. 17: "so it can still be targeted"); it stays, defeated, until the game ends, and never
    // initiates an activation (Q10 A per owner decision 2026-11-20). MC56 pp. 16-17, 20 (scenario rules override RRG
    // per Golden Rule, RRG p. 4).
    if (ctx.state.teams) {
      // What it was as it left play, read before it is marked defeated and leaves its row (`removeDefeatedVillain`).
      const leaving = villainLeavingSnapshot(ctx, villainId);
      const area = areaOfCard(ctx.state, villainId);
      const staysInPlay =
        area !== null &&
        ctx.state.step.phase === "player" &&
        ctx.state.teams.some((team) => team.areaId === area.areaId && team.teamId === ctx.state.activeTeamId);
      updateVillain(ctx, villainId, (v) => ({
        ...v,
        defeated: true,
        ...(staysInPlay ? { defeatedInPlay: true as const } : {}),
      }));
      emit(ctx, { type: "characterDefeated", instanceId: villainId, cardId: villain.cardId });
      pushFrames(ctx, whenDefeated);
      endGame(ctx, { result: "win", reason: "villainDefeated" }, { instanceId: villainId });
      if (staysInPlay || ctx.state.outcome) return null;
      leaveVillainRow(ctx, villainId);
      if (toVictoryDisplay) ctx.state = { ...ctx.state, victoryDisplay: [...ctx.state.victoryDisplay, villainId] };
      return removeDefeatedVillain(ctx, villainId, leaving);
    }
    updateVillain(ctx, villainId, (v) => ({ ...v, defeated: true }));
    emit(ctx, { type: "characterDefeated", instanceId: villainId, cardId: villain.cardId });
    // `victory: "cardAbility"` (The Once and Future Kang): only a card ability wins (docs/phase7-wave2.md §3.4).
    if (ctx.state.scenarioRules.victory === "finalVillainStage" && ctx.state.villains.every((v) => v.defeated)) {
      leaveVillainRow(ctx, villainId);
      if (toVictoryDisplay) ctx.state = { ...ctx.state, victoryDisplay: [...ctx.state.victoryDisplay, villainId] };
      pushFrames(ctx, whenDefeated);
      endGame(ctx, {
        result: "win",
        reason: ctx.state.villains.length > 1 ? "allVillainsDefeated" : "villainDefeated",
      });
      return null;
    }
    // RRG 1.8 "When Defeated Abilities" (p. 48): "A defeated card leaves play after its 'When Defeated' ability is
    // resolved", and "Attachment" (p. 8): an attachment stays in play until its host leaves play. So the villain, its
    // attachments, boost cards and tucked cards stay in play while its When Defeated abilities resolve, and it leaves
    // at the step queued under them (`villainLeavesAfterDefeat`). Owner decision 2026-12-07 (PR #1311, option A):
    // RRG 1.8 over the older ruling HoH #158 (Sep 29, 2022; docs/rulings/rrg-1-0-to-1-4/43-sinister-motives-miles-and-
    // gwen.md), which had Taunting Presence (`sm` 27104) discarded before a Sinister Six villain's When Defeated.
    // The Wrecking Crew's active counter passes as it is defeated, now (`villainDefeatedBookkeeping`); the Sinister
    // Six's, and its signature side scheme's removal, wait for the leave step (`villainLeavesAfterDefeat`).
    updateVillain(ctx, villainId, (v) => ({ ...v, leavesAfterWhenDefeated: true }));
    pushFrames(ctx, [...whenDefeated, villainLeaveFrame(ctx, villainId, toVictoryDisplay)]);
    return villainDefeatedBookkeeping(ctx, villainId);
  }
  // RRG "Villain Defeat": excess damage does not carry over to the new stage. The extreme challenge's A→B (and a
  // per-villain lastStageIndex) is this same advance (docs/phase7-wave1.md §4.6, proposed).
  // Unlike a main scheme's advance, the new stage is not marked as entering play (`entered-since.ts`). Engine
  // assumption: the stages of one villain card share its title (the card data names a side, not a stage), and RRG 1.8
  // "Villain Defeat" (p. 47) makes a new stage of the same title "the same character as the defeated stage for purposes
  // of card abilities" (retaliate, an activation it resumes). A villain whose next stage had a different title would be
  // a new card, to be marked as a main scheme stage is (`noteReplacedInPlay`).
  const titleBefore = titleShowing(ctx.state, villainId);
  updateVillain(ctx, villainId, (v) => ({ ...v, stageIndex: nextIndex }));
  updateInstance(ctx, villainId, (i) => ({ ...i, damage: 0 }));
  endWhileInPlayOnNewTitle(ctx, villainId, titleBefore);
  emit(ctx, { type: "villainStageAdvanced", stageIndex: nextIndex, instanceId: villainId });
  // RRG "Villain Defeat": the next stage is revealed. Same title in Core, so statuses and
  // attachments carry over; the new stage's keywords (toughness) apply, and it goes through the whole reveal (When
  // Revealed, incite, the "when revealed" windows, peril, surge; docs/phase7-wave6.md §3.65, §4.1 Q36).
  applyToughness(ctx, villainId);
  pushFrames(ctx, [
    ...whenDefeated,
    revealNewFaceFrame(ctx, villainId),
    eventFrame(ctx, { kind: "villainStageAdvanced", stageIndex: nextIndex, instanceId: villainId }),
  ]);
  return null;
}

/**
 * `EffectSpec revealNextVillainStage` (docs/phase7-wave8.md §3.18): the stage change of `defeatVillainStage` with no
 * defeat. RRG 1.8 "Villain Defeat" (p. 47): "The next sequential stage of the villain deck is revealed. Set the villain's
 * hit point dial as indicated by that stage". The dial is set to the new stage's printed hit points, so the damage is
 * gone (owner, §4.1 Q11); everything else on the villain stays. Returns whether a stage was revealed: not for a villain
 * out of play or on the last stage of the game's range.
 */
export function revealNextVillainStage(ctx: Ctx, villainId: InstanceId): boolean {
  const villain = villainOf(ctx.state, villainId);
  if (!villain || villain.defeated || !cardsInPlay(ctx.state).includes(villainId)) return false;
  const nextIndex = villain.stageIndex + 1;
  if (nextIndex > villain.lastStageIndex || nextIndex >= villainStageCount(ctx.state, villainId)) return false;
  const fromStageNumber = villainStageOf(ctx.state, villainId).stageNumber;
  const titleBefore = titleShowing(ctx.state, villainId);
  updateVillain(ctx, villainId, (v) => ({ ...v, stageIndex: nextIndex }));
  updateInstance(ctx, villainId, (i) => ({ ...i, damage: 0 }));
  endWhileInPlayOnNewTitle(ctx, villainId, titleBefore);
  emit(ctx, {
    type: "villainStageRevealed",
    instanceId: villainId,
    stageIndex: nextIndex,
    fromStageNumber,
    toStageNumber: villainStageOf(ctx.state, villainId).stageNumber,
    cause: "effect",
  });
  applyToughness(ctx, villainId);
  pushFrames(ctx, [revealNewFaceFrame(ctx, villainId)]);
  return true;
}

/** Slots used by the frame that picks the next active villain from a tie. */
const ACTIVE_CANDIDATES_SLOT = "_activeVillainCandidates";
const NEXT_ACTIVE_SLOT = "_nextActiveVillain";

/**
 * A villain defeated while others remain (The Wrecking Crew insert, "Multiple Villains and Encounter Decks"), all at
 * once: it leaves play (`villainLeavesPlay`), its side scheme is removed (`removeSignatureSideScheme`) and its
 * defeat's bookkeeping follows (`villainDefeatedBookkeeping`). Only the competitive path, whose leader's defeat ends
 * the game, still comes here; every other defeated villain stays in play for its When Defeated abilities
 * (`defeatVillainStage`).
 */
function removeDefeatedVillain(ctx: Ctx, villainId: InstanceId, leaving: VillainLeaving | null): StackFrame | null {
  const to = ctx.state.victoryDisplay.includes(villainId) ? "victoryDisplay" : "removedFromGame";
  villainLeavesPlay(ctx, villainId, to, leaving);
  removeSignatureSideScheme(ctx, villainId);
  passCounterAfterLeaving(ctx, villainId);
  return villainDefeatedBookkeeping(ctx, villainId);
}

/**
 * A defeated villain's stage is removed from the game (RRG 1.8 "Villain Defeat", p. 47), or placed in the victory
 * display (`to`, Victory X): it leaves play, and its attachments, boost cards and tucked cards are discarded as it
 * leaves (RRG 1.8 "Leaves Play", p. 27; "Attachment", p. 8). "Any encounter cards from that villain's deck that are in
 * play remain in play" (The Wrecking Crew insert): nothing else moves. Recorded for "after … leaves play" responses
 * before its attachments go (`recordVillainLeftPlay`). `leaving`: what it was as it left, when read earlier.
 */
function villainLeavesPlay(
  ctx: Ctx,
  villainId: InstanceId,
  to: "victoryDisplay" | "removedFromGame",
  leaving: VillainLeaving | null = villainLeavingSnapshot(ctx, villainId),
): void {
  recordVillainLeftPlay(ctx, villainId, to, leaving);
  discardVillainCarried(ctx, villainId);
  updateVillain(ctx, villainId, ({ leavesAfterWhenDefeated: _, ...v }) => v);
  leaveVillainRow(ctx, villainId);
  if (to === "victoryDisplay" && !ctx.state.victoryDisplay.includes(villainId))
    ctx.state = { ...ctx.state, victoryDisplay: [...ctx.state.victoryDisplay, villainId] };
}

/**
 * The frame under a defeated villain's When Defeated abilities where it leaves play (`EffectSpec
 * villainLeavesAfterDefeat`; RRG 1.8 "When Defeated Abilities", p. 48). `defeatedLeaving` marks it as a defeated card
 * waiting to leave, as an ally's or minion's leaving step is (`leaveAfterWhenDefeated`): it is not defeated again
 * (`defeatPending`) nor a valid target for an ability that would only defeat it (`alreadyDefeated`).
 */
function villainLeaveFrame(ctx: Ctx, villainId: InstanceId, toVictoryDisplay: boolean): StackFrame {
  return {
    ...base(ctx),
    kind: "effects",
    effects: [{ kind: "villainLeavesAfterDefeat", villain: villainId, toVictoryDisplay }],
    cursor: 0,
    bindings: {},
    vars: {},
    scopedPlayerId: null,
    selfInstanceId: villainId,
    controllerId: null,
    event: null,
    eventFrameId: null,
    defeatedLeaving: villainId,
  };
}

/**
 * `EffectSpec villainLeavesAfterDefeat` (and its `HostStep`): the defeated villain's When Defeated abilities have
 * resolved, and it leaves play now (`villainLeavesPlay`). Its attachments' "when this leaves play" interrupts resolve
 * first, while it and they are still in play, in one window (`waitsForHostStep`, docs/phase7-wave5.md §4.1 Q32), and
 * the step then runs again from the stack (`runHostStep`). Then its signature side scheme is removed
 * (`removeSignatureSideScheme`) and the Sinister Six's active counter passes (`passCounterAfterLeaving`). It does not
 * leave again when a When Defeated already took it out of play (a Sinister Six villain's "Set this villain aside",
 * `setVillainsAside`, which discards its attachments and passes the counter as it goes).
 */
export function villainLeavesAfterDefeat(ctx: Ctx, villainId: InstanceId, toVictoryDisplay: boolean): void {
  if (villainOf(ctx.state, villainId)?.leavesAfterWhenDefeated === true) {
    if (waitsForHostStep(ctx, [villainId], { kind: "villainLeavesAfterDefeat", villainId, toVictoryDisplay })) return;
    // Engine reading (no source settles it, #1312): an interrupt that cancels its leaving cancels only that (RRG v1.8
    // "Cancel", p. 11; as for an attachment, docs/phase7-wave5.md §4.1 Q53). The defeat stands, its When Defeated
    // already resolved (p. 48), so the villain and its attachments stay in play, defeated and waiting, and the rest of
    // the defeat below still happens.
    if (!leavingCancelled(ctx.state, villainId))
      villainLeavesPlay(ctx, villainId, toVictoryDisplay ? "victoryDisplay" : "removedFromGame");
  }
  removeSignatureSideScheme(ctx, villainId);
  passCounterAfterLeaving(ctx, villainId);
}

/**
 * "When a villain is defeated, their side scheme is also removed from the game" (The Wrecking Crew insert, "Multiple
 * Villains and Encounter Decks"). Removed, not defeated: no When Defeated and no discard. It goes whether it is in
 * play or still set aside.
 */
function removeSignatureSideScheme(ctx: Ctx, villainId: InstanceId): void {
  // TWC insert removes the signature side scheme on defeat; its own "cannot leave play while <villain> is in play"
  // (RRG 1.8 "Cannot" p. 11) blocks that until the villain has left play (RRG "When Defeated" p. 48, "Damage" p. 14).
  const scheme = mustVillain(ctx.state, villainId).signatureSideSchemeId;
  if (!scheme || ctx.state.removedFromGame.includes(scheme)) return;
  if (cardsInPlay(ctx.state).includes(scheme)) leavePlay(ctx, scheme, { kind: "removedFromGame" });
  else moveCard(ctx, scheme, { kind: "removedFromGame" });
}

/** The Sinister Six's active counter rule (`ScenarioRules.activeCounter` `nextInActivationOrder`; MC27 p. 15). */
const passesAfterLeaving = (state: GameState): boolean => state.scenarioRules.activeCounter === "nextInActivationOrder";

/**
 * The Sinister Six's active counter leaves a defeated villain once it has left play (`passActiveCounter`;
 * docs/phase7-wave5.md §3.1). A villain in a separate game area passed its area's counter as it was defeated.
 */
function passCounterAfterLeaving(ctx: Ctx, villainId: InstanceId): void {
  if (ctx.state.outcome || !passesAfterLeaving(ctx.state) || ctx.state.activeVillainId !== villainId) return;
  if (ctx.state.gameAreas.some((area) => area.villainIds.includes(villainId))) return;
  // MC27 p. 15 "After the villain with the active counter is defeated…": RRG 1.8 "Damage" p. 14 step 9, so the
  // counter passes after the villain leaves play, not before its When Defeated.
  passActiveCounter(ctx, villainId);
}

/**
 * What happens as a villain is defeated while others remain, while it is still in play for its When Defeated
 * abilities (The Wrecking Crew insert, "Multiple Villains and Encounter Decks"): if it held the active counter, "When
 * the active villain is defeated, move the active counter to the villain whose side scheme has the most threat. (In
 * case of a tie, the first player decides.)" A villain with no side scheme in play counts as 0 threat. The tie's
 * question is returned, and resolves before the When Defeated abilities. The Sinister Six's counter waits until the
 * villain has left play instead (`passCounterAfterLeaving`).
 */
function villainDefeatedBookkeeping(ctx: Ctx, villainId: InstanceId): StackFrame | null {
  // A villain in a separate game area passes that area's counter on (docs/phase7-wave2.md §3.1).
  if (leaveAreaOnDefeat(ctx, villainId)) return null;
  if (ctx.state.activeVillainId !== villainId) return null;
  if (passesAfterLeaving(ctx.state)) return null;
  // Villains that fall in one sweep are defeated together (ruling, Jun 2, 2026 (2) answer 1: the damage that brought
  // them down was simultaneous), so the counter moves once, when the last of them has fallen (`settleActiveCounter`),
  // and only villains still in play then can take it. Until that moment it stays on this defeated villain.
  if (fallingTogetherPending(ctx.state, villainId)) return null;
  return nextActiveVillainFrame(ctx, villainId);
}

/**
 * Another villain's defeat from a sweep that defeats several together is still to apply: its event is on the stack
 * (`TriggerEvent characterDefeated.protectionChecked`, set by `checkDefeats` on each of them and on nothing else).
 */
const fallingTogetherPending = (state: GameState, exceptId: InstanceId): boolean =>
  state.stack.some(
    (f) =>
      f.kind === "event" &&
      f.event.kind === "characterDefeated" &&
      f.event.protectionChecked === true &&
      f.event.instanceId !== exceptId &&
      (f.stage === "interrupts" || f.stage === "apply") &&
      villainOf(state, f.event.instanceId)?.defeated === false,
  );

/** The frame `nextActiveVillainFrame` returns, its question not answered yet. */
const asksNextActive = (frame: Extract<StackFrame, { kind: "effects" }>): boolean =>
  frame.effects.some((effect) => effect.kind === "chooseTarget" && effect.slot === NEXT_ACTIVE_SLOT);

/**
 * One of several villains defeated together has resolved, defeated or not (an interrupt replaced it). When it was the
 * last of them and the active counter was left on a defeated villain (`villainDefeatedBookkeeping`), the counter moves
 * now, among the villains that are still in play. With none left it stays where it is, as it does for a single villain.
 */
export function settleActiveCounter(ctx: Ctx, resolvedId: InstanceId): void {
  if (ctx.state.outcome) return;
  if (ctx.state.scenarioRules.activeCounter === "nextInActivationOrder") return;
  if (fallingTogetherPending(ctx.state, resolvedId)) return;
  const holderId = ctx.state.activeVillainId;
  const holder = holderId ? villainOf(ctx.state, holderId) : undefined;
  if (!holderId || !holder?.defeated) return;
  if (ctx.state.gameAreas.some((area) => area.villainIds.includes(holderId))) return;
  // The last of them was the holder itself and its own defeat has just asked: one question, not two.
  if (ctx.state.stack.some((f) => f.kind === "effects" && asksNextActive(f))) return;
  const choice = nextActiveVillainFrame(ctx, holderId);
  if (choice) pushFrames(ctx, [choice]);
}

/**
 * "When the active villain is defeated, move the active counter to the villain whose side scheme has the most threat.
 * (In case of a tie, the first player decides.)" (The Wrecking Crew insert.) A sole candidate takes the counter with no
 * question; with no villain left nothing moves. Returns the frame that asks the first player, for a tie.
 */
function nextActiveVillainFrame(ctx: Ctx, villainId: InstanceId): StackFrame | null {
  const inPlay = cardsInPlay(ctx.state);
  const schemeThreat = (candidate: VillainState): number => {
    const id = candidate.signatureSideSchemeId;
    return id && inPlay.includes(id) ? mustInstance(ctx.state, id).threat : 0;
  };
  // Villains in separate game areas never hold the game's counter. With none left (Kang (I) under `victory:
  // "cardAbility"`), the counter stays on the defeated villain and "the villain" is nobody until one is added.
  const remaining = undefeatedVillains(ctx.state).filter(
    (candidate) => !ctx.state.gameAreas.some((area) => area.villainIds.includes(candidate.instanceId)),
  );
  if (remaining.length === 0) return null;
  const most = Math.max(...remaining.map(schemeThreat));
  const tied = remaining.filter((candidate) => schemeThreat(candidate) === most);
  const [only] = tied;
  if (tied.length === 1 && only) {
    setActiveVillain(ctx, only.instanceId, "activeVillainDefeated");
    return null;
  }
  // A tie: the first player decides (RRG 1.8 "First Player", p. 19). The frame's source is the defeated villain, so
  // the choice carries `firstPlayerTargets` authority (`effectChoiceAuthority`).
  return {
    ...base(ctx),
    kind: "effects",
    effects: [
      {
        kind: "chooseTarget",
        slot: NEXT_ACTIVE_SLOT,
        query: { categories: ["villain"], inSlot: ACTIVE_CANDIDATES_SLOT },
        chooser: { kind: "firstPlayer" },
      },
      { kind: "setActiveVillain", villain: { kind: "slot", slot: NEXT_ACTIVE_SLOT } },
    ],
    cursor: 0,
    bindings: { [ACTIVE_CANDIDATES_SLOT]: tied.map((candidate) => candidate.instanceId) },
    vars: {},
    scopedPlayerId: null,
    selfInstanceId: villainId,
    controllerId: null,
    event: null,
    eventFrameId: null,
  };
}

/**
 * RRG 1.8 "Player Elimination" (p. 34), steps 1–5. Step 3, for "each card in the eliminated player's play area that [is]
 * not owned by that player": a permanent attachment resolves its "attach to" text (removed from the game when it has no
 * valid target), any other permanent card is removed from the game, the rest go to their owners' discard piles. That
 * covers an encounter attachment on the identity (the Power Stone; FAQ "Power Stone (#149)", RRG 1.8 p. 62: "they
 * resolve the 'attach to' text of that attachment. In this case, the Power Stone would be attached to the villain").
 * docs/phase7-wave3.md §3.19.
 */
export function eliminatePlayer(ctx: Ctx, playerId: PlayerId): void {
  const player = mustPlayer(ctx.state, playerId);
  if (player.eliminated) return;

  // With two teams, the player's own team's token, to a teammate (MC56 p. 16, p. 20: "in 2v2 … your remaining
  // teammate"); `teamFirstPlayerOf` and `nextClockwiseTeammate` are the table's token and seat order otherwise.
  if (teamFirstPlayerOf(ctx.state, teamOf(ctx.state, playerId)) === playerId) {
    const next = nextClockwiseTeammate(ctx.state, playerId);
    if (next) {
      setTeamFirstPlayer(ctx, next.playerId);
      // "The first player controls …" is a constant ability, so a card that says it changes control with the token, at
      // step 1 ("the first player token immediately passes", RRG 1.8 "First Player", p. 19). It has left this player's
      // play area before step 3 discards the cards there that they do not own, so an encounter set's ally the first
      // player controls stays in play (docs/phase7-wave7.md §3.25).
      applyFirstPlayerControl(ctx);
    }
  }

  const nextSeat = nextClockwiseTeammate(ctx.state, playerId);
  // Step 3: a card in play there that the player does not own, and is permanent (the one case the keyword does not stop).
  const notOwnedPermanent = (id: InstanceId): boolean =>
    getInstance(ctx.state, id)?.ownerId !== playerId && isPermanent(ctx.state, id, ctx.deps);
  const reattachOrRemove = (id: InstanceId): void => {
    // An encounter attachment resolves its "attach to" text again, and the attaching is announced (docs/phase7-
    // wave10.md §3.19; MC56 p. 20), so "After Cap's Shield is attached to Captain America, give him a tough status
    // card" answers a Shield that comes back from an eliminated player's hero.
    if (rehostPermanentAttachment(ctx, id, identityId)) return;
    // A card a player owns or controls (another player's permanent upgrade here) is moved as it always was.
    const card = ctx.state.cardPool[mustInstance(ctx.state, id).cardId];
    const attachesTo = card && "attachesTo" in card ? card.attachesTo : undefined;
    const context = { selfInstanceId: id, controllerId: null, event: null, bindings: {}, deps: ctx.deps };
    const [host] = attachesTo
      ? attachmentHostCandidates(ctx.state, attachesTo, context).filter((candidate) => candidate !== identityId)
      : [];
    if (host) moveCard(ctx, id, { kind: "attachment", hostInstanceId: host });
    else leaves(id, { kind: "removedFromGame" });
  };
  // "If X leaves play, the players lose the game." (`leavingPlayLoses`): a card step 3 discards or removes leaves play
  // (RRG 1.8 "Leaves Play", p. 27), so the players lose as they would by any other route (docs/phase7-wave7.md §3.25
  // item 4). Read before each move, and recorded once the steps are done. When no player remains, the game is lost by
  // that instead (`allPlayersDefeated`, below): this is the last player's cleanup.
  const lostBy: LeavingLoss[] = [];
  const teamRemains = nextSeat !== undefined && nextSeat.playerId !== playerId;
  const leaves = (id: InstanceId, to: ZoneId): void => {
    // RRG 1.8 "Player Elimination" (p. 34) steps 3-4 place cards from play into discard piles before step 5 removes
    // them, so a replacement of that discard applies (MC16 FAQ p. 21).
    if (eliminationDiscardRedirected(ctx, id, to)) {
      redirectEliminationDiscard(ctx, id, to, lostBy);
      return;
    }
    const source = leavingPlayLoses(ctx.state, ctx.deps, id);
    if (source !== null) lostBy.push({ source, cause: id });
    // What is attached to it leaves with it, whoever owns it (RRG 1.8 "Attach To", p. 8; step 3, "Place each other card
    // in its owner's discard pile"; #1700).
    for (const attachment of inLeavingOrder(ctx.state, mustInstance(ctx.state, id).attachments))
      discardWithLeavingHost(ctx, attachment, lostBy);
    discardTuckedUnder(ctx, id);
    moveCard(ctx, id, to, "top");
  };
  const identityId = player.identity.instanceId;
  for (const id of [...mustInstance(ctx.state, identityId).attachments]) {
    if (notOwnedPermanent(id)) reattachOrRemove(id);
    else leaves(id, discardZoneFor(ctx.state, id));
  }
  // Read now, not from `player`: a card the first player controls left this play area with the token, above. Read again
  // for each card: one that leaves play can send another out of this play area or back into it (a card released from its
  // control, a permanent card unattached from its host).
  const seen = new Set<InstanceId>();
  const nextInPlayArea = () => mustPlayer(ctx.state, playerId).playArea.find((card) => !seen.has(card));
  for (let id = nextInPlayArea(); id !== undefined; id = nextInPlayArea()) {
    seen.add(id);
    if (isMinion(ctx.state, id) && nextSeat) {
      moveCard(ctx, id, { kind: "playArea", playerId: nextSeat.playerId });
      updateInstance(ctx, id, (i) => ({ ...i, engagedWith: nextSeat.playerId }));
      // RRG 1.8 "Player Elimination" (p. 34) step 2: "each of those minions engages the next clockwise player".
      const engaged = engagementFrame(ctx, id);
      if (engaged) pushFrames(ctx, [engaged]);
      continue;
    }
    if (notOwnedPermanent(id)) {
      if (ctx.state.cardPool[mustInstance(ctx.state, id).cardId]?.type === "attachment") reattachOrRemove(id);
      else leaves(id, { kind: "removedFromGame" });
      continue;
    }
    leaves(id, discardZoneFor(ctx.state, id));
  }
  // Marked eliminated before its hand, deck and the rest are emptied into its discard pile, so the emptied deck is not
  // reset (`settlePlayerDecks`): step 5 removes these zones from the game.
  updatePlayer(ctx, playerId, (p) => ({ ...p, eliminated: true }));
  // Their identity leaves with them (step 5), so each card tucked under it is discarded, to its own owner's pile (RRG 1.8
  // "Tuck", p. 45): another player's event under Echo goes back to that player.
  discardTuckedUnder(ctx, identityId);
  // "If a player is eliminated in the middle of an attack, that attack ends" (RRG 1.8 "Player Elimination", p. 34): each
  // attack of theirs underway now is marked to end, at any step (`attackerEliminated`, `eliminated-attack.ts`).
  markAttacksUnderway(ctx, identityId);
  // …and so does any enemy attack underway, whoever it attacks (`markEnemyAttacksUnderway`).
  markEnemyAttacksUnderway(ctx);
  // A card of theirs in the victory display or a scenario's out-of-play area (The Collection) stays there and still
  // counts: step 4 names no zone. An engine reading, after the owner's decision of 2026-10-05 for the victory display
  // (docs/phase7-wave7.md §4.1). One discarded from there later is removed from the game (`moveCardsTo`).
  // Step 4, "each card owned by the eliminated player": the ones in play outside their play area, a player side
  // scheme beside the main scheme or an upgrade on another player's or the villain's card. Each leaves play as any
  // card does, so its threat and tokens are cleared and what is attached to it is discarded.
  for (const id of cardsInPlay(ctx.state)) {
    if (id === identityId || getInstance(ctx.state, id)?.ownerId !== playerId) continue;
    // It left with the card it was attached to, earlier in this step.
    if (!cardsInPlay(ctx.state).includes(id)) continue;
    // Not with a host (`withHost` false): an upgrade held by "upgrades cannot be removed from [its host]" stays.
    const pile: ZoneId = { kind: "discard", playerId };
    // A replaced discard, as in step 3 (`leaves`), of a card nothing keeps in play.
    if (!eliminationDiscardRedirected(ctx, id, pile)) leavePlayAtOnce(ctx, id, pile, "top", false, false, lostBy);
    else if (!staysInPlayAtOnce(ctx, id)) leaves(id, pile);
  }
  // RRG 1.8 "Player Elimination" p. 34: eliminated partway through an ability -> resolve the entire ability; the "attack
  // ends" bullet covers only an attack already underway (cf. Metal Shards ruling, rrg-1-0-to-1-4/48-mutant-genesis.md).
  // Owner call (#816): the played event's attack resolves in full.
  // So a card in hand that an ability still resolving has chosen (Wolverine's Claws' cost picks the event it plays) stays
  // there for that ability; `discardEliminatedHands` clears it once nothing is resolving, or as the game ends
  // (`endGame`).
  // With no other player left the game ends here and nothing more resolves, so nothing is held.
  const othersRemain = ctx.state.players.some((p) => p.playerId !== playerId && !p.eliminated);
  const held = othersRemain ? handCardsHeldByAbilities(ctx.state, playerId) : new Set<InstanceId>();
  // Each move says it is the elimination's (`cardMoved.why`), so the log tells this cleanup from a mill whatever else a
  // move logs beside it (a deck top hidden once the player's constant abilities stop; issue #1118).
  const why = { kind: "playerEliminated" } as const;
  for (const id of [...mustPlayer(ctx.state, playerId).hand]) {
    if (held.has(id)) continue;
    moveCard(ctx, id, { kind: "discard", playerId }, "top", undefined, why);
  }
  for (const id of [...mustPlayer(ctx.state, playerId).deck]) {
    moveCard(ctx, id, { kind: "discard", playerId }, "top", undefined, why);
  }
  for (const id of [...mustPlayer(ctx.state, playerId).dealtEncounter]) {
    moveCard(ctx, id, discardZoneFor(ctx.state, id), "top", undefined, why);
  }
  // An event, or an Invocation card mid-Special (`executeResolveSpecials`), which goes to its own deck's discard pile.
  for (const id of [...mustPlayer(ctx.state, playerId).resolving]) {
    moveCard(ctx, id, discardZoneFor(ctx.state, id), "top", undefined, why);
  }

  // RRG 1.8 "Hit Points" (p. 22): the dial "represents their remaining hit points" and has no reading below zero, so
  // an identity defeated by more damage than it had left stops at zero, as one that stays in play does (`settleDials`,
  // which skips an eliminated player and does not run once the game is over). Read here, after the player's own
  // "+X hit points" cards have left play. The damage was dealt, logged and read in full before this (the sweep's
  // excess, a damage instruction's `amount`).
  const dial = mustInstance(ctx.state, identityId);
  const hp = maxHitPoints(ctx.state, identityId, ctx.deps);
  if (hp !== undefined && dial.damage > hp) {
    updateInstance(ctx, identityId, (i) => ({ ...i, damage: hp }));
    emit(ctx, {
      type: "damageBeyondZeroLost",
      instanceId: identityId,
      cardId: dial.cardId,
      amount: dial.damage - hp,
      damage: hp,
    });
  }

  emit(ctx, { type: "playerEliminated", playerId });

  const [lost] = teamRemains ? lostBy : [];
  if (lost) {
    const { source, cause } = lost;
    endGame(
      ctx,
      {
        result: "loss",
        reason: "cardAbility",
        sourceInstanceId: source,
        ...(source !== cause ? { causeInstanceId: cause } : {}),
      },
      { instanceId: source, playerId },
    );
  }
  // Competitive: a team with every identity defeated has lost, the other team's win condition (MC56 p. 17, Q8 A: any
  // cause); with every seat out the game closes at once (`closeCompetitiveIfDue`). MC56 pp. 16-17, 20 (scenario rules
  // override RRG per Golden Rule, RRG p. 4).
  if (ctx.state.teams) {
    const team = teamOf(ctx.state, playerId);
    if (teamEliminated(ctx.state, team)) endGame(ctx, { result: "loss", reason: "allPlayersDefeated" }, { playerId });
    return;
  }
  if (ctx.state.players.every((p) => p.eliminated)) {
    endGame(ctx, { result: "loss", reason: "allPlayersDefeated" });
  }
}

/** Marks every attack by `identityId` on the stack (`Frame<"event">.attackerEliminated`): it was underway. */
function markAttacksUnderway(ctx: Ctx, identityId: InstanceId): void {
  ctx.state = {
    ...ctx.state,
    stack: ctx.state.stack.map((frame) =>
      frame.kind === "event" && frame.event.kind === "attack" && frame.event.attackerInstanceId === identityId
        ? { ...frame, attackerEliminated: true as const }
        : frame,
    ),
  };
}

/**
 * The cards in `playerId`'s hand that an ability of theirs still on the stack has chosen: bound in its `ability` frame
 * (what paying its cost chose, `chooseCard`) or in one of its `effects` frames. An elimination partway through that
 * ability leaves them in hand so the ability resolves in full (RRG 1.8 "Player Elimination", p. 34; #816).
 */
function handCardsHeldByAbilities(state: GameState, playerId: PlayerId): ReadonlySet<InstanceId> {
  const hand = new Set(mustPlayer(state, playerId).hand);
  const held = new Set<InstanceId>();
  if (hand.size === 0) return held;
  for (const frame of state.stack) {
    if ((frame.kind !== "ability" && frame.kind !== "effects") || frame.controllerId !== playerId) continue;
    for (const ids of Object.values(frame.bindings)) for (const id of ids) if (hand.has(id)) held.add(id);
  }
  return held;
}

/**
 * `EffectSpec sitOutScenario` for one player (owner decision 66B, docs/phase7-wave9.md §4.1). The elimination is the
 * ordinary one, so everything that skips an eliminated player skips this seat: no hand, no encounter cards, no turn,
 * not a target or a chooser. During setup the seat also leaves `GameState.startingPlayerCount`, the one count per
 * player values read, and a pod's own count of the players in the game (`PodState.playersInGameAtStart`); a remote
 * pod coordinator is not told (no campaign plays in a pod today). When it was the last seat, `eliminatePlayer` has
 * already ended the game as a loss and the count is left alone, so it never reads 0.
 */
export function sitOutScenario(ctx: Ctx, playerId: PlayerId): void {
  const player = getPlayer(ctx.state, playerId);
  if (!player || player.eliminated) return;
  eliminatePlayer(ctx, playerId);
  if (ctx.state.step.phase !== "setup" || ctx.state.players.every((p) => p.eliminated)) return;
  const identity = cardOf(ctx.state, player.identity.instanceId);
  const obligationCardId = identity?.type === "hero_identity" ? identity.obligationCardId : undefined;
  if (obligationCardId !== undefined) {
    for (const deckId of ctx.state.encounterDeckOrder) {
      for (const id of [...encounterDeckOf(ctx.state, deckId).deck]) {
        if (getInstance(ctx.state, id)?.cardId === obligationCardId) moveCard(ctx, id, { kind: "removedFromGame" });
      }
    }
  }
  const startingPlayerCount = ctx.state.startingPlayerCount - 1;
  const pod = ctx.state.pod;
  ctx.state = {
    ...ctx.state,
    startingPlayerCount,
    ...(pod ? { pod: { ...pod, playersInGameAtStart: pod.playersInGameAtStart - 1 } } : {}),
  };
  updatePlayer(ctx, playerId, (p) => ({ ...p, sittingOut: true }));
  emit(ctx, { type: "playerSatOut", playerId, startingPlayerCount });
}
