/**
 * Names the *source* of a pending choice — the card, and where it can be
 * pinned down exactly, the ability — for the choice sheet's header.
 *
 * Reported bug: every `chooseTarget` prompt titled itself "Choose a target"
 * with no hint of which card was asking. After paying for Doctor Strange's
 * Spell Mastery, a bare sheet appeared with no mention of Crimson Bands of
 * Cyttorak; the same for a basic attack/thwart's own target choice. The
 * engine sends `ChoicePrompt`'s `chooseTarget.abilityId` as `null` for every
 * effect-driven target choice (`packages/engine/src/resolve/effects-frame.ts`),
 * so the fix has to come from somewhere else the prompt already points to:
 * `PendingChoice.frameId`, which names a frame on `GameState.stack`
 * (`packages/engine/src/stack.ts`).
 *
 * Built without an engine change (a concurrent session owns `packages/engine`
 * right now) — every field this module reads already exists:
 *  - `payForCard`/`payForAbility` name their own `instanceId`/`abilityId`
 *    directly on the prompt. Full fidelity, always.
 *  - `declareDefender` names the attacking enemy on `prompt.attack`.
 *  - a `window` frame (`chooseTriggers`/`orderTriggers`, or a card paying its
 *    own cost inside a timing window) names its candidate's instance and
 *    ability directly (`StackFrame` "window", `paying`/`pending`/`queue`).
 *  - an `effects` frame (`chooseTarget`, `chooseCards`, `choosePlayer`,
 *    `chooseOption`, a `chooseAttachmentTarget` raised mid-ability) names
 *    `selfInstanceId` — the card whose ability's effects are running — but
 *    *not* which of that card's abilities it is. See "KNOWN GAP" below.
 *  - `enemyAttack`/`enemyScheme`/`reveal`/`playCard` frames name the
 *    activating/revealed/played card directly (`playCard` also names
 *    `triggeredAbilityId` when the play was itself the answer to a window).
 *
 * KNOWN GAP, for `game-rules-architect`/`ability-scripting-engineer`: a
 * `chooseTarget`/`chooseCards`/`choosePlayer` prompt raised from inside a
 * card with *more than one* currently active ability can only be traced back
 * to the card, never the specific ability, because the "effects" `StackFrame`
 * (`packages/engine/src/stack.ts`) carries `selfInstanceId` but no
 * `AbilityId` — `resolve/ability.ts`'s `executeAbilityFrame` pops the
 * `"ability"` frame (which does carry `abilityId`) *before* pushing the
 * effects frame that runs its effects, and `resolve/frames.ts`'s
 * `pushEffects` has no field to carry it through even if it wanted to. This
 * is the actual reason every `chooseTarget` call site hardcodes
 * `abilityId: null` (`resolve/effects-frame.ts`, `resolve/defeat.ts`) even
 * though `ChoicePrompt`'s `chooseTarget` variant already reserves the field.
 * A card with exactly one live ability isn't ambiguous (there is nothing
 * else it could be), so this module still names the ability in that — the
 * overwhelmingly common — case; only a card with two or more live abilities
 * degrades to the card name alone. The precise, minimal engine fix: add
 * `abilityId: AbilityId | null` to the `"effects"` `StackFrame`, set from
 * `Frame<"ability">.abilityId` in `executeAbilityFrame` just before it pops
 * that frame, threaded through `pushEffects`'s spec; then have
 * `requestTargetChoice` and `resolve/effects-frame.ts`'s other two
 * `chooseTarget` call sites read it off the frame instead of `null`.
 */

import { cardNameResolverOf } from "./option-label-text.js";
import { loneDiscardOf } from "./held-pick.js";
import type { AbilityId } from "@mc/content";
import { en } from "../i18n/en.js";
import { languageNow, t, tPlural, type MessageKey } from "../i18n/translate.js";
import type {
  ChoiceList,
  ChoiceOption,
  ChoicePrompt,
  EngineDeps,
  GameState,
  InstanceId,
  PendingChoice,
  PlayerId,
  ResourceRequirement,
  SetupInstructionSource,
  StackFrame,
  StatusName,
} from "@mc/engine";
import {
  activeAbilityRefs,
  cardOf,
  EACH_PLAYER_DISCARD_SLOT,
  getInstance,
  locateCard,
  playDestinationOfOption,
} from "@mc/engine";
import { setupCallCopyFor } from "../campaign/story.js";
import { abilityLabelOf } from "./ability-label.js";
import { costChoiceTitle } from "./cost-choice-model.js";
import { cardName, formWords, numberWord, seatFormName, shortFaceUpName } from "./names.js";

/** The card (and, when unambiguous, the ability) a pending choice traces back to. */
export interface ChoiceSource {
  readonly instanceId: InstanceId;
  readonly abilityId: AbilityId | null;
}

/**
 * The card with exactly one currently active ability — the one case an
 * ability-less `effects`/`enemyAttack`/… frame can still name an ability by
 * deduction rather than a guess (see this module's own "KNOWN GAP").
 */
function onlyActiveAbility(state: GameState, instanceId: InstanceId): AbilityId | null {
  const refs = activeAbilityRefs(state, instanceId);
  return refs.length === 1 ? refs[0]!.id : null;
}

/** The "1A" / "2A" of a main scheme whose A side prints `abilityId`, else null. */
function aSideOf(state: GameState, instanceId: InstanceId, abilityId: AbilityId | null | undefined): string | null {
  const card = cardOf(state, instanceId);
  if (!abilityId || card?.type !== "main_scheme") return null;
  const stage = card.stages.find((candidate) => candidate.aSide.abilities.some((ability) => ability.id === abilityId));
  return stage ? `${stage.stageNumber}A` : null;
}

/** A source card's name, with the side when it is a main scheme's A side that is asking: "Under Siege (1A)". */
export function sourceNameOf(state: GameState, source: ChoiceSource, name: string): string {
  const side = aSideOf(state, source.instanceId, source.abilityId);
  return side ? `${name} (${side})` : name;
}

/** `choice`'s own frame on `state.stack`, or null when it names none (a phase-owned choice, e.g. a mulligan) or the frame has already resolved. */
function frameOf(state: GameState, choice: PendingChoice): StackFrame | null {
  if (choice.frameId === null) return null;
  return state.stack.find((frame) => frame.frameId === choice.frameId) ?? null;
}

/**
 * The card (and ability, where it can be pinned down) a pending choice is
 * actually about. Null when nothing in `PendingChoice`/`state.stack` names
 * one — a phase-owned choice (mulligan, discard to hand size), or a
 * multi-member `damageGroup` frame with no single source.
 */
export function choiceSourceOf(state: GameState, choice: PendingChoice): ChoiceSource | null {
  const prompt = choice.prompt;
  // Full fidelity, straight off the prompt — no stack lookup needed.
  if (prompt.kind === "payForCard" || prompt.kind === "payForAbility") {
    return { instanceId: prompt.instanceId, abilityId: prompt.abilityId };
  }
  if (prompt.kind === "declareDefender") {
    return { instanceId: prompt.attack.enemyInstanceId, abilityId: null };
  }
  // Which resources paid (wave 8 row 79): the prompt names the card (or its ability) the payment was for.
  if (prompt.kind === "choosePaidResources") {
    return { instanceId: prompt.instanceId, abilityId: prompt.abilityId ?? null };
  }
  // A cost that picks cards names the card paying it: an interrupt's in a window, or an action's before it is sent
  // (`view/local-choice.ts`, which has no frame to trace back).
  if (prompt.kind === "chooseCostCards") return { instanceId: prompt.instanceId, abilityId: prompt.abilityId };
  // A tie for a constant's ranked target names the card whose constant it is.
  if (prompt.kind === "chooseRankedTie") return { instanceId: prompt.sourceInstanceId, abilityId: null };

  const frame = frameOf(state, choice);
  if (!frame) return null;
  switch (frame.kind) {
    case "ability":
      return { instanceId: frame.instanceId, abilityId: frame.abilityId };
    case "effects":
      return frame.selfInstanceId
        ? {
            instanceId: frame.selfInstanceId,
            // A main scheme's A side (1A, 2A) is not among its active abilities: the frame names it, so the sheet
            // quotes the side that asks rather than the B side (issue #1677).
            abilityId: aSideOf(state, frame.selfInstanceId, frame.abilityId)
              ? frame.abilityId!
              : onlyActiveAbility(state, frame.selfInstanceId),
          }
        : null;
    case "window": {
      const candidate = frame.paying ?? frame.pending[0] ?? frame.queue[0];
      return candidate ? { instanceId: candidate.instanceId, abilityId: candidate.abilityId } : null;
    }
    case "enemyAttack":
      return { instanceId: frame.enemyInstanceId, abilityId: null };
    case "enemyScheme":
      return { instanceId: frame.enemyInstanceId, abilityId: null };
    case "reveal":
      return { instanceId: frame.instanceId, abilityId: null };
    case "characterBoost":
      return { instanceId: frame.characterInstanceId, abilityId: null };
    case "playCard":
      return { instanceId: frame.instanceId, abilityId: frame.triggeredAbilityId };
    case "event":
    case "damageGroup":
      // No single source card: an event frame's own "who did this" is a player action or an activation this
      // module already covers separately (`enemyAttack`/`enemyScheme`), and a damage group splits several members'
      // damage at once.
      return null;
  }
}

/**
 * The printed setup instruction a pending choice is raised by, when it is one rather than a card: a campaign
 * instruction ("Setup: In player order, each player must search the encounter deck and discard pile for a minion…",
 * MC27 p. 22's reputation node 9) or a scenario's own setup instruction. The engine carries it on every effects frame
 * such an instruction pushes (`StackFrame` "effects" `instruction`), so this is a straight read. Null for a choice a
 * card raises (`choiceSourceOf` names that one) and for a phase-owned choice.
 */
export function choiceInstructionOf(state: GameState, choice: PendingChoice): SetupInstructionSource | null {
  const frame = frameOf(state, choice);
  return frame?.kind === "effects" ? (frame.instruction ?? null) : null;
}

/** The header's name for a setup instruction: which printed setup is asking, not its full text. */
export function instructionHeaderName(instruction: SetupInstructionSource): string {
  const copy = instruction.kind === "campaign" ? setupCallCopyFor(instruction.instructionId) : null;
  if (copy) return copy.name;
  return instruction.kind === "campaign" ? "Campaign setup" : "Scenario setup";
}

/** Who pays a delegable part of a cost (`DelegableCostPart`), by part. */
const COST_PART_TITLES: Readonly<Record<string, MessageKey>> = {
  damageSelf: "choice.title.costPart.damageSelf",
  indirectDamage: "choice.title.costPart.indirectDamage",
  discardFromDeck: "choice.title.costPart.discardFromDeck",
  discardRandomFromHand: "choice.title.costPart.discardRandomFromHand",
  dealEncounterCards: "choice.title.costPart.dealEncounterCards",
};

/**
 * The question a campaign setup instruction's "choose a player" asks, by instruction id: the engine's `choosePlayer`
 * carries no prompt text, so the sheet would read "Longshot: choose a player" with no hint what the pick does.
 * MojoMania's Longshot reveal (insert p. 13/17): the chosen seat reveals him and he joins that player.
 */
const SETUP_PLAYER_QUESTIONS: Readonly<Record<string, string>> = {
  "mojo.s2.setup.longshot": "Who reveals Longshot? He joins that player.",
  "mojo.s3.setup.longshot": "Who reveals Longshot? He joins that player.",
};

export function setupPlayerQuestionFor(instruction: SetupInstructionSource, prompt: ChoicePrompt): string | null {
  if (instruction.kind !== "campaign" || prompt.kind !== "choosePlayer") return null;
  return SETUP_PLAYER_QUESTIONS[instruction.instructionId] ?? null;
}

/**
 * The question of an expert campaign's heal instruction (`healForThreat`, `healWithFacedownCard`; MC45 pp. 12 to 20):
 * the engine's `chooseOption` carries only the two answers, so the sheet would read "Campaign setup: choose one". A
 * defeated seat is asked to rejoin ("Rejoin at full · +3 threat" / "Sit this scenario out"); a living one, whether to
 * heal. Read off the first option's label, since the instruction ids differ in each scenario. Null for any other
 * option choice.
 */
export function setupOptionQuestionFor(
  instruction: SetupInstructionSource,
  prompt: ChoicePrompt,
  options: readonly { readonly label: string }[],
): string | null {
  if (instruction.kind !== "campaign" || prompt.kind !== "chooseOption") return null;
  const first = options[0]?.label ?? "";
  if (first.startsWith("Rejoin ")) return "Rejoin your team?";
  if (first.startsWith("Heal to full")) return "Heal your identity to full?";
  // Agents of S.H.I.E.L.D.'s expert heal (`healRecForSecret`): healing by REC for a secret counter on a Board Member.
  if (first.startsWith("Heal REC")) return "Heal your identity?";
  return null;
}

/**
 * The overlay title for a `chooseCostCards` prompt (docs/phase7-wave4.md §3.17: Stand Together's "exhaust an
 * [Avenger] character and a [Guardian] character" cost, `InPlayCostMode`), one verb per mode. Falls back to a
 * generic phrase for a mode this module doesn't recognize rather than the sheet's own bare "Choose".
 *
 * `damage` (Thwip Thwip!, `spdr` 31017: "Deal 1 damage to a [Web-Warrior] character you control →") names the
 * amount when the caller has it (`promptTitleOf`, reading it off the ability's own `AbilityCost.damageCards`), and
 * falls back to the bare verb when it doesn't (this function's own unit tests, which pass no amount at all).
 */
export function costCardsPromptTitleOf(mode: string | undefined, damageAmount?: number): string {
  if (mode === "damage") {
    return damageAmount === undefined
      ? t("choice.title.costDamage")
      : t("choice.title.costDamageN", { amount: damageAmount });
  }
  const verbs: Record<string, MessageKey> = {
    exhaust: "choice.title.costExhaust",
    ready: "choice.title.costReady",
    return: "choice.title.costReturn",
    discard: "choice.title.costDiscard",
    status: "choice.title.costStatus",
    // "Remove all flame counters from X enemies →" (`chooseTargets`, #1172): the cards the cost names.
    choose: "choice.title.costChoose",
    // The cards in hand a "discard N cards from your hand" cost of an interrupt or response is paid with.
    discardFromHand: "choice.title.costDiscardFromHand",
  };
  return t((mode && verbs[mode]) || "choice.title.costCard");
}

/** `StatusName` as `AbilityCost.divide`'s own printed noun: "stun"/"confuse"/"tough" cards. */
const STATUS_NOUN: Readonly<Record<StatusName, MessageKey>> = {
  stunned: "choice.statusNoun.stunned",
  confused: "choice.statusNoun.confused",
  tough: "choice.statusNoun.tough",
  weakened: "choice.statusNoun.weakened",
  empowered: "choice.statusNoun.empowered",
};

/**
 * The overlay title for a `divide` prompt (`EffectSpec divide`, docs/phase7-wave2.md §3.7): "Divide 2 damage among
 * these characters", or, for a status division (Thwip Thwip!, `spdr` 31017: "deal 2 stun cards, divided as you
 * choose, among up to 2 enemies"), "Divide 2 stun cards among up to 2 enemies" — the `maxTargets` cap is worth
 * naming up front, since it is the reason the same 2 cards can't all go on one enemy.
 */
function dividePromptTitleOf(
  what: "damage" | "threat" | string,
  amount: number,
  maxTargets: number | undefined,
): string {
  if (what === "damage") return t("choice.title.divideDamage", { amount });
  if (what === "threat") return t("choice.title.divideThreat", { amount });
  if (what === "heal") return t("choice.title.healDamage", { amount });
  const nounKey = (STATUS_NOUN as Partial<Record<string, MessageKey>>)[what];
  const base = tPlural("choice.title.divideCards", amount, { noun: nounKey ? t(nounKey) : what });
  return maxTargets === undefined ? base : t("choice.title.divideAmong", { base, max: maxTargets });
}

/**
 * "Spend 2 resources?", or with a `distinctTypes` rule (docs/phase7-wave6.md §3.69) "Spend 2 different resources?" when
 * every spent resource must differ, else "Spend 3 resources, at least 2 different?". The count is the requirement's
 * total; a requirement of nothing keeps the bare title.
 */
export function spendResourcesTitleOf(
  requirement: ResourceRequirement,
  distinctTypes?: number,
  required?: boolean,
): string {
  const total =
    (requirement.generic ?? 0) +
    (requirement.physical ?? 0) +
    (requirement.mental ?? 0) +
    (requirement.energy ?? 0) +
    (requirement.wild ?? 0);
  if (total <= 0) return t(required ? "choice.title.spendResourcesNow" : "choice.title.spendResourcesAsk");
  // A payment nobody may skip is not a question (`playFromHand.mustPay`).
  if (required) return tPlural("choice.title.spend", total);
  if (distinctTypes === undefined || distinctTypes <= 1) return tPlural("choice.title.spendAsk", total);
  // `distinctTypes` above 1 needs at least two resources, so these two are always plural.
  if (distinctTypes >= total) return t("choice.title.spendDifferent", { count: total });
  return t("choice.title.spendAtLeastDifferent", { count: total, distinct: distinctTypes });
}

/** "Payment short. Spend 1 more resource?" (#1235): a resource ability's own cost failed and the payment is short. */
export function shortfallTitleOf(requirement: ResourceRequirement): string {
  const total =
    (requirement.generic ?? 0) +
    (requirement.physical ?? 0) +
    (requirement.mental ?? 0) +
    (requirement.energy ?? 0) +
    (requirement.wild ?? 0);
  return tPlural("shortfall.title", total, { count: total });
}

/**
 * "Spend 2 resources of the same type to change to hero form?" (`RuleSpec formChangeCost`, docs/phase7-wave8.md
 * §3.63): the additional cost to change form, asked as a card's effect changes the player's form. Selecting nothing
 * declines, so the title is a yes/no question like the other payment prompts. `sameType` below the total reads
 * "Spend 3 resources, 2 of one type, to change to hero form?".
 */
export function formChangeCostTitleOf(
  requirement: ResourceRequirement,
  formChangeCost: { readonly to: string; readonly sameType?: number },
): string {
  const total =
    (requirement.generic ?? 0) +
    (requirement.physical ?? 0) +
    (requirement.mental ?? 0) +
    (requirement.energy ?? 0) +
    (requirement.wild ?? 0);
  const destination = `to change to ${formWords(formChangeCost.to)}?`;
  if (total <= 0) return `Pay ${destination}`;
  const noun = total === 1 ? "resource" : "resources";
  const { sameType } = formChangeCost;
  if (sameType === undefined || sameType <= 1) return `Spend ${total} ${noun} ${destination}`;
  if (sameType >= total) return `Spend ${total} ${noun} of the same type ${destination}`;
  return `Spend ${total} ${noun}, ${sameType} of one type, ${destination}`;
}

/**
 * The mission's damage pool (`EffectSpec assignDamage` with `sequential`, wave 8 §3.37): the engine asks first for the
 * character (a `chooseTarget` in slot `assignDamage`) and then, when the character can take more than 1, how much of
 * the pool (a `chooseNumber` whose frame is still on the same effect). The pool left is not on the prompt; it is the
 * frame variable `_pool.left`, read here the way the deck-discard size is.
 */
export const DAMAGE_POOL_SLOT = "assignDamage";
const DAMAGE_POOL_LEFT = "_pool.left";

/** The damage left in the pool the choice's frame is dealing out, or null when that frame is not dealing one. */
export function damagePoolLeft(
  state: GameState | undefined,
  choice: Partial<Pick<PendingChoice, "frameId">>,
): number | null {
  if (!state || choice.frameId === null || choice.frameId === undefined) return null;
  const frame = state.stack.find((candidate) => candidate.frameId === choice.frameId);
  if (frame?.kind !== "effects" || frame.effects[frame.cursor]?.kind !== "assignDamage") return null;
  return frame.vars[DAMAGE_POOL_LEFT] ?? null;
}

/** "Mission damage pool, 3 left: choose a target" / "...: deal how much?"; "N left" is left out when the pool is unreadable. */
export function damagePoolTitleOf(step: "target" | "amount", left: number | null): string {
  const pool = left === null ? t("choice.title.damagePool") : t("choice.title.damagePoolLeft", { left });
  return t(step === "target" ? "choice.title.damagePoolTarget" : "choice.title.damagePoolAmount", { pool });
}

/** "Pair the cards with characters" (`pairCards`, wave 8 §3.36): the pairing model is `view/pair-cards-model.ts`. */
export const pairCardsTitle = (): string => t("choice.title.pairCards");

/** "Choose who attacks", "Choose who thwarts", "Choose who attacks or thwarts" (`chooseBasicPower`, wave 8 §3.64). */
export function basicPowerTitleOf(powers: readonly ("attack" | "thwart")[]): string {
  const hasAttack = powers.includes("attack");
  const hasThwart = powers.includes("thwart");
  if (hasAttack && hasThwart) return t("choice.title.whoAttacksOrThwarts");
  return t(hasThwart ? "choice.title.whoThwarts" : "choice.title.whoAttacks");
}

/** The target half of a card-instructed basic power (`chooseBasicPowerTarget`). */
export const basicPowerTargetTitleOf = (power: "attack" | "thwart", mayDivide?: boolean): string => {
  const base = t(power === "thwart" ? "choice.title.schemeToThwart" : "choice.title.enemyToAttack");
  return mayDivide ? t("choice.title.orSeveralToDivide", { base }) : base;
};

/** "Which resources paid?" (`choosePaidResources`, wave 8 row 79): the sets differ to a card reading the payment. */
export const choosePaidResourcesTitle = (): string => t("choice.title.paidResources");

/** "Choose what your wild counts as" (`declareWildTypes`, wave 8 §3.62): one declaration for each wild paid. */
export const declareWildTypesTitleOf = (wilds: number): string =>
  wilds === 1
    ? t("choice.title.wildCountsAs")
    : t("choice.title.wildsCountAs", { count: languageNow() === "en" ? numberWord(wilds) : String(wilds) });

/**
 * The size of a "discard up to N cards from the top of your deck" cost (`AbilityCost.discardFromDeck` with `choose`,
 * wave 8 §3.55). The engine raises it as a plain `chooseNumber` whose very next step is `payDeckDiscardChoice`, so the
 * title is read off the choice's own frame ("Discard up to 3 cards from your deck"); false for any other number.
 */
export function isDeckDiscardSize(state: GameState | undefined, choice: Pick<PendingChoice, "frameId">): boolean {
  if (!state || choice.frameId === null || choice.frameId === undefined) return false;
  const frame = state.stack.find((candidate) => candidate.frameId === choice.frameId);
  return frame?.kind === "effects" && frame.effects[frame.cursor + 1]?.kind === "payDeckDiscardChoice";
}

/** Whether a `chooseNumber` asks for the X of a Response's or Interrupt's cost (the engine's `askCostX`). */
function isCostX(state: GameState | undefined, choice: Pick<PendingChoice, "frameId">): boolean {
  if (!state || choice.frameId === null) return false;
  const frame = state.stack.find((candidate) => candidate.frameId === choice.frameId);
  return frame?.kind === "window" && frame.awaiting === "costX";
}

/** What a `chooseFromList` prompt asks for, by its list (docs/phase7-wave7.md §3.33). */
const CHOICE_LIST_TITLES: Record<ChoiceList, MessageKey> = { cardType: "choice.title.cardType" };

/**
 * "Where does Colossus go?" for the engine's effect-path destination question (`EffectSpec playFromHand` while a
 * mission is in play, MC45 p. 5): a `chooseOption` whose every option id names a place (`playDestinationOfOption`)
 * and whose `ref` is the card being played. The same words as the hand's destination bar
 * (`play-destination.ts`'s `PlayDestinationChoice.prompt`). Null for any other `chooseOption`.
 */
export function playDestinationTitleOf(
  state: GameState | undefined,
  options: readonly { readonly optionId: string; readonly label: string; readonly ref: ChoiceOption["ref"] }[],
): string | null {
  if (options.length === 0 || options.some((option) => playDestinationOfOption(option.optionId) === undefined)) {
    return null;
  }
  const ref = options[0]!.ref;
  if (state && ref.kind === "card") return t("choice.title.whereDoes", { name: cardName(state, ref.instanceId) });
  // Without the state to read the card from, the label says it: "Play <name> to your area".
  const named = /^Play (.+) to (?:your area|the .+)$/.exec(options[0]!.label);
  return named ? t("choice.title.whereDoes", { name: named[1]! }) : t("choice.title.whereDoesIt");
}

/** The end-of-phase prompt for a Forced Action that is still owed: nothing else can be done until one is used. */
export const forcedActionTitle = (): string => t("choice.title.forcedAction");
/** A target pick that moves the active counter (Breakout stage 1B, Buddy System): "Choose the new active villain". */
export const chooseActiveVillainTitle = (): string => t("choice.title.chooseActiveVillain");

/**
 * The one player who controls every card `options` offers, when that is not `chooser`; null when an option is not a
 * card in play, the cards have different controllers, or they are the chooser's own.
 */
function otherControllerOf(
  state: GameState,
  options: PendingChoice["options"] | undefined,
  chooser: PlayerId,
): PlayerId | null {
  if (!options || options.length === 0) return null;
  let found: PlayerId | null = null;
  for (const option of options) {
    if (option.ref.kind !== "card") return null;
    const controller = getInstance(state, option.ref.instanceId)?.controllerId ?? null;
    if (controller === null || (found !== null && controller !== found)) return null;
    found = controller;
  }
  return found === chooser ? null : found;
}

/**
 * The design's overlay titles for every `PendingChoice.prompt` kind (`scenes/choice.ts`'s own overlay header, moved
 * here so it can be unit tested the way every other view model in this file is). `orderCards`/`chooseBottomCards`
 * (`reorderCards`'s three-step split, `packages/engine/src/resolve/effects-frame.ts`) share one kind family across
 * several different piles — give each its own title instead of reusing one pile's for all of them, including the
 * player-deck top/bottom split Global Logistics (`gmw` 16034) reorders, not just the encounter deck's.
 */
export function promptTitleOf(
  prompt: ChoicePrompt,
  deps: EngineDeps,
  counts?: Pick<PendingChoice, "minSelections"> &
    Partial<Pick<PendingChoice, "frameId" | "maxSelections" | "options" | "playerId" | "onBehalfOf">>,
  /** With the choice's frame, lets a `chooseNumber` raised by a deck-discard cost say what the number is for. */
  state?: GameState,
): string {
  const kind = prompt.kind;
  // One card that may go or stay is asked by its name wherever the question is worded (#1827).
  const lone = state && counts ? loneDiscardOf(state, { ...counts, prompt }) : null;
  if (lone) return lone.title;
  // RRG 1.8 "End of Player Phase" (p. 17): a player may discard any number, then must discard down to hand size.
  // Title the question by what is owed: "Discard any cards?" when nothing is, and when some are, the floor and why
  // ("Discard at least 2 (hand size 5)"; the sheet's count line adds that more may go).
  if (kind === "discardDownToHandSize" && counts) {
    return counts.minSelections > 0
      ? t("choice.title.discardAtLeast", { count: counts.minSelections, handSize: prompt.handSize })
      : t("choice.title.discardAny");
  }
  if (kind === "orderCards") {
    if (prompt.to === "playerDeckTop") return t("choice.title.orderDeckTop");
    if (prompt.to === "playerDeckBottom") return t("choice.title.orderDeckBottom");
    return t(prompt.to === "encounterDeckBottom" ? "choice.title.orderPileBottom" : "choice.title.orderPileTop");
  }
  if (kind === "chooseCostCards") {
    // "Each hero discards N cards from hand →" (#1218): the engine asks each paying player in turn, so name whose it is.
    if (prompt.slot === EACH_PLAYER_DISCARD_SLOT && state && counts?.playerId) {
      const player = state.players.find((p) => p.playerId === counts.playerId);
      const hero = player ? shortFaceUpName(state, player.identity.instanceId) : counts.playerId;
      return tPlural("eachPlayerDiscard.title", counts.minSelections, { hero });
    }
    const amount = prompt.mode === "damage" ? deps.abilities[prompt.abilityId]?.cost?.damageCards?.amount : undefined;
    // An amount given as a value ("deal X damage", #1172) is not known here: the bare verb.
    return costCardsPromptTitleOf(prompt.mode, typeof amount === "number" ? amount : undefined);
  }
  if (kind === "divide") {
    const base = dividePromptTitleOf(prompt.what, prompt.amount, prompt.maxTargets);
    return prompt.eachAtLeast === undefined
      ? base
      : t("choice.title.divideEachAtLeast", { base, count: prompt.eachAtLeast });
  }
  if (kind === "chooseCostCounters")
    return costChoiceTitle({ kind: "counters", min: prompt.min, max: prompt.max, label: prompt.counterType });
  if (kind === "choosePaidResources") return choosePaidResourcesTitle();
  if (kind === "pairCards") return pairCardsTitle();
  if (kind === "chooseTarget" && prompt.slot === DAMAGE_POOL_SLOT) {
    return damagePoolTitleOf("target", counts ? damagePoolLeft(state, counts) : null);
  }
  if (kind === "chooseNumber") {
    const left = counts ? damagePoolLeft(state, counts) : null;
    if (left !== null) return damagePoolTitleOf("amount", left);
    if (counts && isDeckDiscardSize(state, { frameId: counts.frameId ?? null })) {
      return prompt.min <= 1
        ? tPlural("choice.title.deckDiscardUpTo", prompt.max)
        : t("choice.title.deckDiscardRange", { min: prompt.min, max: prompt.max });
    }
    if (counts && isCostX(state, { frameId: counts.frameId ?? null })) return t("costChoice.counters.chooseX");
    return prompt.min === prompt.max
      ? t("choice.title.numberExact", { n: prompt.min })
      : t("choice.title.numberRange", { min: prompt.min, max: prompt.max });
  }
  if (kind === "spendResources") {
    if (prompt.shortfall) return shortfallTitleOf(prompt.requirement);
    return prompt.formChangeCost
      ? formChangeCostTitleOf(prompt.requirement, prompt.formChangeCost)
      : spendResourcesTitleOf(prompt.requirement, prompt.distinctTypes, prompt.required === true);
  }
  // The player phase cannot end until one of these Forced Actions is used (RRG 1.8 "Action", p. 6; `forcedAction`).
  if (kind === "chooseOption" && prompt.forcedAction) return forcedActionTitle();
  if (kind === "chooseOption" && counts?.options) {
    const destination = playDestinationTitleOf(state, counts.options);
    if (destination) return destination;
  }
  if (kind === "chooseBasicPower") return basicPowerTitleOf(prompt.powers);
  if (kind === "chooseBasicPowerTarget") return basicPowerTargetTitleOf(prompt.power, prompt.mayDivide === true);
  if (kind === "declareWildTypes") return declareWildTypesTitleOf(prompt.wilds);
  if (kind === "chooseFromList") return t(CHOICE_LIST_TITLES[prompt.list]);
  // docs/phase7-wave7.md §3.83: a fact from outside the game, reported by the asked player.
  if (kind === "reportFact") {
    return t(prompt.fact === "minutesAway" ? "choice.title.onBreak" : "choice.title.talkedThisPhase");
  }
  // A part of a cost any player may help pay, asked by `EffectSpec useActionAbility` (`CostSelection.paidBy`).
  if (kind === "choosePlayer" && prompt.slot.startsWith("costPart.")) {
    return t(COST_PART_TITLES[prompt.slot.slice("costPart.".length)] ?? "choice.title.whoPays");
  }
  // An any-player-control card an effect puts into play (RRG 1.8 pp. 32-33): name the card being placed.
  if (kind === "choosePlayer" && prompt.cardInstanceId !== undefined && state) {
    return t("choice.title.whoControls", { name: cardName(state, prompt.cardInstanceId) });
  }
  if (kind === "discardRestricted") {
    const limit = languageNow() === "en" ? numberWord(prompt.limit) : String(prompt.limit);
    return t("choice.title.discardRestricted", { limit });
  }
  // A constant's "the minion with the lowest SCH" with several tied: which one gets it (engine `ranked-picks.ts`).
  if (kind === "chooseRankedTie") {
    const { order, stat } = prompt.ranked;
    // "The minion with the most remaining hit points" (#1223).
    const value =
      stat === "remainingHp"
        ? t(order === "highest" ? "choice.rank.mostHp" : "choice.rank.fewestHp")
        : t(order === "highest" ? "choice.rank.highest" : "choice.rank.lowest", { stat: statWord(stat) });
    // A per-player ranking names the player whose engaged cards are tied.
    return prompt.group !== undefined && state
      ? t("choice.title.rankedTieAmong", { value, who: seatFormName(state, prompt.group) })
      : t("choice.title.rankedTie", { value });
  }
  // A pick the card itself words, so its role is clear ("Move a counter FROM which ...?", issue #911).
  // A card's own question: a message key the app translates, else text shown as it is (a mod pack's own wording).
  if (kind === "chooseTarget" && prompt.title) {
    // A pick among another player's cards (the first player choosing for an encounter card that targets, RRG 1.8
    // "First Player", p. 19; #1357): the card's `<key>.forOther` wording says who picks and whose cards they are.
    const owner = state && counts?.playerId ? otherControllerOf(state, counts.options, counts.playerId) : null;
    const forOther = `${prompt.title}.forOther`;
    if (owner !== null && Object.hasOwn(en, forOther)) {
      return t(forOther as MessageKey, { owner: seatFormName(state!, owner) });
    }
    return Object.hasOwn(en, prompt.title) ? t(prompt.title as MessageKey) : prompt.title;
  }
  if (kind === "divideEvenlyRemainder") return t("choice.title.divideEvenlyRemainder");
  // Toughness and retaliate that waited for a reveal's end (#1827) are effects to put in order, not keywords to pick from.
  if (
    kind === "orderKeywords" &&
    (prompt.retaliates || counts?.options?.some(({ optionId }) => optionId.includes(":")))
  )
    return t("choice.title.orderTriggers");
  const titles: Record<string, MessageKey> = {
    declareDefender: "choice.title.declareDefender",
    discardDownToHandSize: "choice.title.discardDownToHandSize",
    mulligan: "choice.title.mulligan",
    chooseMinionToActivate: "choice.title.chooseMinionToActivate",
    orderEnemies: "choice.title.orderEnemies",
    orderPlayers: "choice.title.orderPlayers",
    chooseBottomCards: "choice.title.chooseBottomCards",
    orderTriggers: "choice.title.orderTriggers",
    // A revealed minion with both Quickstrike and Teamwork: the first player picks which resolves first.
    orderKeywords: "choice.title.orderKeywords",
    // The quickstrikes and teamworks of the minions an "each time" loop put into play (ruling 38): the first player orders them.
    orderLoopKeywords: "choice.title.orderLoopKeywords",
    // Incite, printed When Revealed and surge share a timing (FFG ruling, Sep 22, 2026): the first player orders them.
    orderWhenRevealed: "choice.title.orderWhenRevealed",
    chooseTriggers: "choice.title.chooseTriggers",
    chooseTarget: "choice.title.chooseTarget",
    chooseAttachmentTarget: "choice.title.chooseAttachmentTarget",
    chooseCards: "choice.title.chooseCards",
    lookAt: "choice.title.lookAt",
    // docs/phase7-wave7.md §3.81: the options are cards outside the game (`ChoiceRef cardDefinition`).
    searchCollection: "choice.title.searchCollection",
    chooseOption: "choice.title.chooseOption",
    choosePlayer: "choice.title.choosePlayer",
    orderSpecials: "choice.title.orderSpecials",
    payForCard: "choice.title.payForCard",
    payForAbility: "choice.title.payForAbility",
    spendResources: "choice.title.spendResources",
    discardOverAllyLimit: "choice.title.discardOverAllyLimit",
    discardOverPlayerSideSchemeLimit: "choice.title.discardOverPlayerSideSchemeLimit",
    assignIndirectDamage: "choice.title.assignIndirectDamage",
  };
  const title = titles[kind];
  return t(title ?? "choice.title.generic");
}

/**
 * The choice sheet's header line: "Crimson Bands of Cyttorak — Special:
 * choose a target", "Doctor Strange: choose a target", "Campaign setup:
 * choose cards" for a choice a setup instruction raises
 * (`choiceInstructionOf`), or `genericTitle` unchanged when nothing can be
 * traced back at all — the sheet's own previous, anonymous title, never
 * blanked out.
 *
 * `genericTitle` is `scenes/choice.ts`'s own `promptTitle(choice.prompt.kind)`
 * ("Choose a target", "Pay for this ability?", …): this module adds *who's
 * asking* in front of it rather than re-wording what it already says, so a
 * prompt kind this module doesn't specially recognize still reads sensibly.
 *
 * `localName` calls the asking card by its name in the player's language, as the log does: for a table of loose cards.
 */
export function choiceHeaderText(
  state: GameState,
  choice: PendingChoice,
  deps: EngineDeps,
  genericTitleIn: string,
  localName = false,
): string {
  // The options are the cards that owe the action: the title says so, with no one card named as the asker.
  if (choice.prompt.kind === "chooseOption" && choice.prompt.forcedAction) return genericTitleIn;
  const genericTitle = choosesActiveVillain(state, choice, deps) ? chooseActiveVillainTitle() : genericTitleIn;
  const source = choiceSourceOf(state, choice);
  const instruction = source ? null : choiceInstructionOf(state, choice);
  let named: string;
  if (source) {
    const english = cardName(state, source.instanceId);
    const label = source.abilityId ? abilityLabelOf(state, source.instanceId, source.abilityId, deps) : english;
    const local = localName ? cardNameResolverOf(state)(english) : undefined;
    named = sourceNameOf(
      state,
      source,
      local && label.startsWith(english) ? `${local}${label.slice(english.length)}` : label,
    );
  } else if (instruction) {
    const question = setupPlayerQuestionFor(instruction, choice.prompt);
    if (question) return question;
    const optionQuestion = setupOptionQuestionFor(instruction, choice.prompt, choice.options);
    if (optionQuestion) return optionQuestion;
    named = instructionHeaderName(instruction);
  } else {
    return genericTitle;
  }
  return `${named}: ${genericTitle.charAt(0).toLowerCase()}${genericTitle.slice(1)}`;
}

/** The choice sheet's header: what the player is doing, and (when a card or setup instruction is asking) who is asking. */
export interface ChoiceHeader {
  readonly title: string;
  readonly subtitle: string | null;
}

/**
 * The deck every option of a card pick sits in, named for the title ("the encounter deck", "your deck", "Tigra's
 * deck"), or null when the options are not all cards of one deck. The pick is the same whether the cards are the whole
 * deck (a search) or its top few (a look), so the words say only where they are.
 */
function pickedFromDeck(state: GameState, choice: PendingChoice): string | null {
  if (choice.prompt.kind !== "chooseCards" || choice.options.length === 0) return null;
  let found: string | null = null;
  for (const option of choice.options) {
    // A hidden-hand pick (`facedown: true`): the options name an owner, never a card.
    if (option.ref.kind === "facedownCard") {
      const here = t("choice.deck.hand", { name: seatFormName(state, option.ref.ownerId) });
      if (found !== null && found !== here) return null;
      found = here;
      continue;
    }
    if (option.ref.kind !== "card") return null;
    const zone = locateCard(state, option.ref.instanceId);
    let here: string | null = null;
    if (zone?.kind === "encounterDeck") here = t("choice.deck.encounter");
    else if (zone?.kind === "deck") {
      here =
        zone.playerId === choice.playerId
          ? t("choice.deck.yours")
          : t("choice.deck.theirs", { name: seatFormName(state, zone.playerId) });
    }
    if (here === null || (found !== null && found !== here)) return null;
    found = here;
  }
  return found;
}

/** `orderLoopKeywords`' subtitle: why the first player is ordering keywords at all. */
export const loopKeywordsSubtitle = (): string => t("choice.subtitle.loopKeywords");

/**
 * The sheet's header as two lines. A card pick out of a deck is titled by what the player is doing ("Choose cards from
 * the encounter deck") with the card or setup instruction that asks as the subtitle, rather than "Iron Man: choose
 * cards", which read as if Iron Man were the one choosing. Every other choice keeps 's one line,
 * which already leads with its source, and has no subtitle.
 */
export function choiceHeaderOf(
  state: GameState,
  choice: PendingChoice,
  deps: EngineDeps,
  genericTitle: string,
  localName = false,
): ChoiceHeader {
  // Minions an "each time" loop put into play (ruling 38): their keywords wait for the loop, and the player is asked
  // for an order they may not expect, so the subtitle says why.
  if (choice.prompt.kind === "orderLoopKeywords") {
    return { title: choiceHeaderText(state, choice, deps, genericTitle, localName), subtitle: loopKeywordsSubtitle() };
  }
  const deck = pickedFromDeck(state, choice);
  if (deck === null) return { title: choiceHeaderText(state, choice, deps, genericTitle, localName), subtitle: null };
  const source = choiceSourceOf(state, choice);
  const instruction = source ? null : choiceInstructionOf(state, choice);
  const subtitle = source
    ? sourceNameOf(
        state,
        source,
        source.abilityId
          ? abilityLabelOf(state, source.instanceId, source.abilityId, deps)
          : cardName(state, source.instanceId),
      )
    : instruction
      ? instructionHeaderName(instruction)
      : null;
  return { title: t("choice.title.chooseFromDeck", { deck }), subtitle };
}

/** The card whose art the choice sheet should thumbnail beside the header — `choiceSourceOf`'s own instance, when there is one. */
export function choiceHeaderInstanceId(state: GameState, choice: PendingChoice): InstanceId | null {
  return choiceSourceOf(state, choice)?.instanceId ?? null;
}

/**
 * The count line under the end-of-phase discard's title. A bare "select 2–7" reads as a range of how many to discard
 * that the player must hit; the rule is a floor (RRG 1.8 "End of Player Phase", p. 18: "may discard any number ... and
 * must discard down to their hand size"), so the line says "at least" and that more may go. Null for any other prompt.
 */
export function discardCountNoteOf(
  prompt: ChoicePrompt,
  counts: Pick<PendingChoice, "minSelections" | "maxSelections">,
): string | null {
  if (prompt.kind !== "discardDownToHandSize") return null;
  if (counts.minSelections <= 0) return t("choice.discard.any");
  const least = t("choice.discard.atLeast", { count: counts.minSelections });
  return counts.maxSelections > counts.minSelections ? `${least} · ${t("choice.discard.more")}` : least;
}

/**
 * The discard's title and line for a hand that shows its picks: a short title, and the line counts down what is still
 * owed as cards are picked.
 */
export function heldDiscardWordsOf(
  handSize: number,
  counts: Pick<PendingChoice, "minSelections" | "maxSelections">,
  picked: number,
): { readonly title: string; readonly line: string } {
  const { minSelections: least, maxSelections: most } = counts;
  if (least <= 0) return { title: t("choice.title.discardAny"), line: t("choice.discard.any") };
  const title = t("handPick.owed", { count: least });
  if (picked < least)
    return {
      title,
      line: `${tPlural("handPick.left", least - picked)} · ${t("handPick.handSize", { count: handSize })}`,
    };
  return { title, line: picked < most ? t("choice.discard.more") : t("handPick.ready") };
}

/** True when `node`, anywhere in an ability's effect tree, is a `setActiveVillain` that reads the answer bound to `slot`. */
function setsActiveVillainFrom(node: unknown, slot: string): boolean {
  if (Array.isArray(node)) return node.some((child) => setsActiveVillainFrom(child, slot));
  if (typeof node !== "object" || node === null) return false;
  const record = node as Record<string, unknown>;
  const villain = record.villain as { kind?: unknown; slot?: unknown } | undefined;
  if (record.kind === "setActiveVillain" && villain?.kind === "slot" && villain.slot === slot) return true;
  return Object.values(record).some((child) => setsActiveVillainFrom(child, slot));
}

/**
 * True when a `chooseTarget` is the pick that decides the new active villain (Breakout's stage 1B, Buddy System): the
 * asking card's ability moves the active counter to whatever this slot was answered with. Read off the ability's own
 * effects, so the prompt can say so without the client knowing any card.
 */
export function choosesActiveVillain(state: GameState, choice: PendingChoice, deps: EngineDeps): boolean {
  const prompt = choice.prompt;
  if (prompt.kind !== "chooseTarget") return false;
  const source = choiceSourceOf(state, choice);
  if (!source) return false;
  const abilityIds = source.abilityId
    ? [source.abilityId]
    : activeAbilityRefs(state, source.instanceId, deps).map((ref) => ref.id);
  return abilityIds.some((id) => setsActiveVillainFrom(deps.abilities[id], prompt.slot));
}

/** A stat's short label in the app's language ("SCH", Spanish "PLA"), or the stat upper-cased when it has none. */
function statWord(stat: string): string {
  const key = `cardIcons.stat.${stat}`;
  return Object.hasOwn(en, key) ? t(key as MessageKey) : stat.toUpperCase();
}
