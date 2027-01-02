/**
 * Choosing an either/or cost branch, or how many counters an "up to N" cost removes — made up front, like every
 * other cost pick (RRG 1.8 "Initiating Abilities", p. 24, step 5; docs/phase7-wave3.md §3.32, §3.36). `legalActions`
 * offers the payable branches (`LegalAction.costBranches`) and the counter range (`LegalAction.costCounters`), but
 * `example` only ever answers with the engine's own default (the first payable branch; the most counters) — the
 * same gap `discard-choice-model.ts` fills for a "discard N cards" cost, mirrored here for these two.
 *
 * The branch labels are drawn straight from the ability's own printed `AbilityCost` shape (a small, generic
 * describer covering the handful of cost kinds cycle 2 actually combines in an `either`), not restated as prose
 * anywhere else — so a new `either` cost the pool adds later still gets a legible label with no client change,
 * as long as its branches use vocabulary this file already knows.
 */
import {
  activeAbilityRefs,
  cardOf,
  anyCounterCostChoice,
  costAsDetermined,
  inPlayPicksOf,
  playCostWith,
  resolveValue,
  type AbilityCost,
  type Command,
  type CostSelection,
  type EngineDeps,
  type GameState,
  type InPlayCombined,
  type InstanceId,
  type LegalAction,
  type PlayerId,
  type StatusName,
  type TargetQuery,
} from "@mc/engine";
import type { AbilityId } from "@mc/content";
import { t, tPlural, type MessageKey } from "../i18n/translate.js";
import { eachPlayerPhrase } from "./ability-label.js";
import { shownCounterName } from "./grid-space-name.js";
import { traitWord } from "./ability-refusal.js";
import { COUNT_BUTTON_LIMIT } from "./quick-numbers.js";

export type CostChoicePrompt =
  | { readonly kind: "branch"; readonly options: readonly { readonly branch: number; readonly label: string }[] }
  | {
      readonly kind: "counters";
      readonly min: number;
      readonly max: number;
      readonly label: string;
      /** `"x"`: the number is a cost's X (`LegalAction.costX`, #1172), sent as `costSelection.x`, not a counter count. */
      readonly selects?: "x";
      /** The numbers offered when they are not every one from `min` to `max` (a cost's payable X values). */
      readonly values?: readonly number[];
    }
  /**
   * "Remove a counter from a [[Tech]] upgrade →" on a card holding more than one type (`counterTypesPromptFor`; review
   * of #1172): each way of making up the count from the types it holds, sent as `costSelection.counterTypes`.
   */
  | {
      readonly kind: "counterTypes";
      readonly options: readonly {
        readonly counterTypes: Readonly<Record<string, number>>;
        readonly label: string;
      }[];
    };

/** The numbers a counter-count prompt offers: its `values`, else every one from `min` to `max`. */
export function costCountValues(prompt: Extract<CostChoicePrompt, { kind: "counters" }>): readonly number[] {
  return prompt.values ?? Array.from({ length: prompt.max - prompt.min + 1 }, (_, i) => prompt.min + i);
}

/**
 * How a counter-count prompt is drawn: a button per number, or, past `COUNT_BUTTON_LIMIT`, a − / + stepper over the
 * sorted values with a few quick numbers (`quickNumbers`), which takes the same room however many there are.
 */
export function costCountsMode(prompt: Extract<CostChoicePrompt, { kind: "counters" }>): "buttons" | "stepper" {
  return costCountValues(prompt).length > COUNT_BUTTON_LIMIT ? "stepper" : "buttons";
}

/** The stepper's position in the sorted values: where it starts (the smallest), and one step either way, clamped. */
export const stepperStart = (): number => 0;
export function stepperMove(index: number, delta: number, count: number): number {
  return Math.max(0, Math.min(count - 1, index + delta));
}

/**
 * The question the cost-choice bar asks. A counter count says what the number is for ("Remove how many chi counters?"):
 * "How many chi?" alone read as a caption, and the numbers beside it went unpressed (issue #856).
 */
export function costChoiceTitle(prompt: CostChoicePrompt): string {
  // The arrow points at the choices: the bar's red title read as the button to press (#1339).
  if (prompt.kind === "branch") return t("costChoice.branch.title");
  if (prompt.kind === "counterTypes") return t("costChoice.counterTypes.title");
  if (prompt.selects === "x") return t("costChoice.counters.chooseX");
  if (prompt.label === "counters") return t("costChoice.counters.title");
  return t("costChoice.counters.titleOf", { type: counterTypeName(prompt.label) });
}

/**
 * The `AbilityCost` an action's `useAbility`/action-triggered `playCard` would pay, mirroring
 * `discard-choice-model.ts`'s own lookup — resolved with `costAsDetermined` so a `conditional` cost (Navigation
 * Column, 16172) shows the branch the board actually has, not the printed template.
 */
export function actionAbilityCost(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  action: LegalAction["action"],
  /** The event's Action ability being played, when the player chose one of several (`playCard.abilityId`). */
  abilityId?: AbilityId,
): AbilityCost | undefined {
  if (action.kind === "useAbility") {
    return costAsDetermined(state, deps, action.instanceId, playerId, deps.abilities[action.abilityId]?.cost);
  }
  if (action.kind !== "playCard") return undefined;
  // The whole cost of the play, as the engine prices and pays it (`playCostWith`): the event's Action cost with the
  // card's additional cost to play ("As an additional cost to play this event, exhaust Arms (Intact) or destroy it").
  return playCostWith(
    state,
    deps,
    action.instanceId,
    playerId,
    eventActionCost(state, deps, playerId, action.instanceId, abilityId),
  );
}

/**
 * The cost of the Action ability an event resolves when played, as determined; none when it has no Action, and none for
 * any other card: an upgrade's Action (Energy Channel) is used once it is in play, not paid for to play it.
 */
function eventActionCost(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  instanceId: InstanceId,
  abilityId?: AbilityId,
): AbilityCost | undefined {
  if (cardOf(state, instanceId)?.type !== "event") return undefined;
  for (const ref of activeAbilityRefs(state, instanceId)) {
    if (abilityId !== undefined && ref.id !== abilityId) continue;
    const definition = deps.abilities[ref.id];
    if (definition?.trigger.kind === "action") {
      return costAsDetermined(state, deps, instanceId, playerId, definition.cost);
    }
  }
  return undefined;
}

/** The game the cost is described against, to show the real count of a cost sized by the board. */
type ResolveContext = {
  readonly state: GameState;
  readonly deps: EngineDeps;
  readonly selfInstanceId: InstanceId;
  readonly controllerId: PlayerId;
} | null;

const IN_PLAY_VERB = {
  exhaust: "costChoice.cost.inPlay.exhaust",
  ready: "costChoice.cost.inPlay.ready",
  return: "costChoice.cost.inPlay.return",
  discard: "costChoice.cost.inPlay.discard",
  damage: "costChoice.cost.inPlay.damage",
  flip: "costChoice.cost.inPlay.flip",
  status: "costChoice.cost.inPlay.status",
  choose: "costChoice.cost.inPlay.choose",
} as const satisfies Readonly<Record<string, MessageKey>>;

/** "a support", "an ally": one card of a category, with its article, for the categories a cost names. */
const ONE_OF_CATEGORY = {
  ally: "costChoice.cost.noun.ally",
  support: "costChoice.cost.noun.support",
  upgrade: "costChoice.cost.noun.upgrade",
  minion: "costChoice.cost.noun.minion",
  enemy: "costChoice.cost.noun.enemy",
} as const satisfies Readonly<Record<string, MessageKey>>;

const RESOURCE_WORD = {
  physical: "board.bar.resource.physical",
  mental: "board.bar.resource.mental",
  energy: "board.bar.resource.energy",
  wild: "board.bar.resource.wild",
} as const satisfies Readonly<Record<string, MessageKey>>;

const STATUS_WORD: Readonly<Record<StatusName, MessageKey>> = {
  stunned: "costChoice.cost.status.stunned",
  confused: "costChoice.cost.status.confused",
  tough: "costChoice.cost.status.tough",
  weakened: "costChoice.cost.status.weakened",
  empowered: "costChoice.cost.status.empowered",
};

/** A printed resource type as the player reads it ("energy", "Energía"); an unknown one as the data names it. */
const resourceWord = (type: string): string =>
  type in RESOURCE_WORD ? t(RESOURCE_WORD[type as keyof typeof RESOURCE_WORD]) : type;

/**
 * "a support", "a character", "a card": one card a query asks for, by the category it names (an identity or ally is a
 * character, RRG 1.8 "Character", p. 13), else "a card", then narrowed by the printed trait and resource it asks for.
 */
/**
 * A query for characters: an ally with an identity or a hero (Raft Breakout's `["identity", "ally"]`, the Disasters'
 * `["hero", "ally"]`, 60177-60179), and nothing else.
 */
function asksForCharacters(query: TargetQuery): boolean {
  const categories = query.categories ?? [];
  return (
    categories.length === 2 &&
    categories.includes("ally") &&
    (categories.includes("identity") || categories.includes("hero"))
  );
}

const STAT_WORD = {
  atk: "cardIcons.stat.atk",
  thw: "cardIcons.stat.thw",
  def: "cardIcons.stat.def",
  rec: "cardIcons.stat.rec",
  sch: "cardIcons.stat.sch",
} as const satisfies Readonly<Record<InPlayCombined["stat"], MessageKey>>;

/** A value as printed: a constant's number, or "X" for one the game works out. */
function printedNumberOf(value: InPlayCombined["moreThan"]): number | string {
  if (typeof value === "number") return value;
  return value.kind === "const" ? value.value : "X";
}

function oneCardPhrase(query: TargetQuery): string {
  const categories = query.categories ?? [];
  const isCharacter = asksForCharacters(query);
  const only = categories.length === 1 ? categories[0] : undefined;
  let noun = isCharacter
    ? t("costChoice.cost.noun.character")
    : only !== undefined && only in ONE_OF_CATEGORY
      ? t(ONE_OF_CATEGORY[only as keyof typeof ONE_OF_CATEGORY])
      : t("costChoice.cost.noun.card");
  if (typeof query.trait === "string") noun = t("costChoice.cost.withTrait", { noun, trait: traitWord(query.trait) });
  if (query.printedResource) {
    noun = t("costChoice.cost.withResource", { noun, resource: resourceWord(query.printedResource) });
  }
  return noun;
}

/**
 * "exhaust Arms (Intact)", "discard a support with the Persona trait", "discard 2 Gadget cards": a cost paid with cards
 * in play (`exhaustCards`, `flipCards`, …), named by the title its query asks for when it names one, else by the kind
 * of card one pick takes, else by how many cards it takes.
 */
function inPlayPickPhrase(cost: AbilityCost): readonly string[] {
  return inPlayPicksOf(cost).map(({ mode, pick }) => {
    const exactlyOne = !pick.count && pick.min === 1 && pick.max === 1;
    const named = typeof pick.query.name === "string" ? pick.query.name : null;
    // A pick sized by a value ("X enemies", `InPlayCostPick.count`) is said as X.
    const count = pick.count
      ? "X"
      : pick.max === undefined
        ? pick.min <= 1
          ? t("costChoice.cost.count.any")
          : t("costChoice.cost.count.orMore", { count: pick.min })
        : pick.min === pick.max
          ? `${pick.min}`
          : `${pick.min}-${pick.max}`;
    const what = named
      ? exactlyOne
        ? named
        : `${count} ${named}`
      : exactlyOne
        ? oneCardPhrase(pick.query)
        : asksForCharacters(pick.query)
          ? t("costChoice.cost.charactersOf", { count })
          : t("costChoice.cost.cardsOf", { count });
    // Raft Breakout (60150): "any number of characters with a combined THW of more than 2".
    const combined = pick.combined
      ? t("costChoice.cost.withCombined", {
          noun: what,
          stat: t(STAT_WORD[pick.combined.stat]),
          moreThan: printedNumberOf(pick.combined.moreThan),
        })
      : what;
    return t(IN_PLAY_VERB[mode], { what: combined });
  });
}

/**
 * "The top N cards of your deck", for `AbilityCost.discardFromDeck` — a plain number, or a `ValueSpec` (Shield
 * Spell, `mts` 21061: `eventAmount`, sized from a damage event this description is shown before any attack starts;
 * Aunt May & Uncle Ben, `spdr` 31007: `ifElse(isAlterEgo(), 3, 2)`).
 *
 * Resolved to the real number this cost would pay right now whenever there's a game to resolve it against
 * (`resolveContext`) — the same number `describeCost`'s caller already has state for. Without one (this function's
 * own unit tests, which call it directly), or for a value nothing here can resolve without an event in progress
 * (`eventAmount`), this falls back to a phrase that reads the value's own printed shape instead of the number:
 * `ifElse(isAlterEgo(), …)`'s "the top 2 (3 in alter-ego) cards", the same two counts Aunt May & Uncle Ben prints.
 */
function discardFromDeckPhrase(
  value: NonNullable<AbilityCost["discardFromDeck"]>,
  resolveContext: ResolveContext,
): string {
  if (typeof value === "number") return tPlural("costChoice.cost.discardTop", value);
  // "Discard up to 3 cards from the top of your deck →": a size the payer chooses (docs/phase7-wave8.md §3.55).
  if ("choose" in value) {
    const { min, max } = value.choose;
    return min <= 1 ? t("costChoice.cost.discardTopUpTo", { max }) : t("costChoice.cost.discardTopRange", { min, max });
  }
  if (value.kind !== "eventAmount") {
    if (resolveContext) {
      const { state, deps, selfInstanceId, controllerId } = resolveContext;
      const n = resolveValue(state, value, { selfInstanceId, controllerId, event: null, bindings: {}, deps }, deps);
      return tPlural("costChoice.cost.discardTop", n);
    }
    if (value.kind === "conditional" && value.then.kind === "const" && value.else.kind === "const") {
      return t("costChoice.cost.discardTopAlterEgo", { count: value.else.value, alterEgo: value.then.value });
    }
  }
  return t("costChoice.cost.discardTopUnknown");
}

/** "discard a card from your hand with a printed energy resource" (Haywire 29038), "discard up to 2 cards from your hand". */
function discardFromHandPhrase(pick: NonNullable<AbilityCost["discardFromHand"]>): string {
  const { min, max, filter } = pick;
  let phrase =
    max === min
      ? tPlural("costChoice.cost.discardHand", min)
      : max !== undefined
        ? t("costChoice.cost.discardHandUpTo", { max })
        : t("costChoice.cost.discardHandAny");
  if (typeof filter?.trait === "string")
    phrase = t("costChoice.cost.withTrait", { noun: phrase, trait: traitWord(filter.trait) });
  if (filter?.printedResource) {
    phrase = t("costChoice.cost.withResource", { noun: phrase, resource: resourceWord(filter.printedResource) });
  }
  return phrase;
}

/**
 * "remove confused" (Titanium Exoskeleton, 40091, issue #1608: "remove a confused or stunned status card from attached
 * enemy"): a status card discarded from the cards `discardStatus.from` names. Two branches of one either/or cost can
 * differ only by the status, so the status is what the label says; the card it comes off is the one the card text
 * names, and naming it too cut both labels short on a phone, alike again.
 */
const discardStatusPhrase = ({ status }: NonNullable<AbilityCost["discardStatus"]>): string =>
  t("costChoice.cost.removeStatus", { status: t(STATUS_WORD[status]) });

/**
 * A short phrase for one cost, in the player's language, naming each part the payer gives up: the either/or cost
 * bar labels each branch with it, so two branches must never read alike when they cost different things (#1608).
 * `resolveContext` lets `discardFromDeck` show a `ValueSpec`'s real, resolved count; omit it only where there's no game
 * to resolve against.
 */
export function describeCost(cost: AbilityCost, resolveContext: ResolveContext = null): string {
  const parts: string[] = [];
  if (cost.changeForm) {
    parts.push(
      t(cost.changeForm === "hero" ? "costChoice.cost.changeForm.hero" : "costChoice.cost.changeForm.alterEgo"),
    );
  }
  if (cost.exhaustIdentity) parts.push(t("costChoice.cost.exhaustHero"));
  else if (cost.exhaustSelf) parts.push(t("costChoice.cost.exhaustSelf"));
  const everyone = eachPlayerPhrase(cost.eachPlayer);
  if (everyone) parts.push(everyone);
  if (cost.resources !== undefined) {
    parts.push(
      typeof cost.resources === "number"
        ? tPlural("costChoice.cost.spendAny", cost.resources)
        : t("costChoice.cost.spend", {
            list: Object.entries(cost.resources)
              .filter(([, n]) => (n ?? 0) > 0)
              .map(([type, n]) => t("costChoice.cost.typedResources", { count: n ?? 0, type: resourceWord(type) }))
              .join(", "),
          }),
    );
  }
  if (cost.resourcesX) parts.push(t("costChoice.cost.spendUpTo", { max: cost.resourcesX.max ?? "X" }));
  if (cost.spendCounters) {
    const { amount, counterType, upTo } = cost.spendCounters;
    const type = counterTypeName(counterType);
    // An amount read from the board (a value spec, 61009) is said as X rather than printed as an object.
    parts.push(
      typeof amount !== "number"
        ? t("costChoice.cost.removeCountersX", { type })
        : upTo
          ? tPlural("costChoice.cost.removeCountersUpTo", amount, { type })
          : tPlural("costChoice.cost.removeCounters", amount, { type }),
    );
  }
  if (cost.dealEncounterCards) parts.push(tPlural("costChoice.cost.dealEncounter", cost.dealEncounterCards));
  if (cost.discardFromDeck !== undefined) parts.push(discardFromDeckPhrase(cost.discardFromDeck, resolveContext));
  if (cost.discardFromHand) parts.push(discardFromHandPhrase(cost.discardFromHand));
  parts.push(...inPlayPickPhrase(cost));
  if (cost.discardStatus) parts.push(discardStatusPhrase(cost.discardStatus));
  if (typeof cost.damageSelf === "number") {
    parts.push(
      t(cost.damageSelfUnpreventable ? "costChoice.cost.takeUnpreventable" : "costChoice.cost.take", {
        count: cost.damageSelf,
      }),
    );
  } else if (cost.damageSelf) parts.push(t("costChoice.cost.takeSome"));
  if (typeof cost.indirectDamage === "number") {
    parts.push(t("costChoice.cost.takeIndirect", { count: cost.indirectDamage }));
  }
  if (cost.healIdentity) parts.push(t("costChoice.cost.healIdentity", { count: cost.healIdentity }));
  if (cost.healCharacter) parts.push(t("costChoice.cost.healCharacter", { count: cost.healCharacter.amount }));
  if (cost.discardSelf) parts.push(t("costChoice.cost.discardSelf"));
  return parts.length > 0 ? parts.join(", ") : t("costChoice.cost.fallback");
}

/**
 * The either/or branch an action is paid on when the player is not asked which: the one branch `legalActions` lists as
 * payable. Without it the payment step reads the cost as the engine's default, the first branch, which may be the one
 * that cannot be paid. Sinking Ferry with too few [energy] left only "exhaust a hero or ally you control": after the
 * player picked the ally the board asked for two [energy] (issue #993). Undefined when there is a real choice (the
 * branch prompt answers it) or no either/or cost.
 */
export function impliedCostSelection(entry: LegalAction): CostSelection | undefined {
  const only = entry.costBranches?.length === 1 ? entry.costBranches[0] : undefined;
  return only === undefined ? undefined : { branch: only };
}

/**
 * The selection a payment step uses: what the player answered (a branch, a counter count) over the implied branch, so a
 * counter count asked on the one payable branch still carries that branch.
 */
export function mergedCostSelection(entry: LegalAction, picked?: CostSelection): CostSelection | undefined {
  const implied = impliedCostSelection(entry);
  const merged = implied || picked ? { ...implied, ...picked } : undefined;
  // The list is judged on the example's picks (`LegalAction.costX`). An X only one value can pay is never asked (`costChoicePromptFor`), so it is named here: the engine's own smallest,
  // sent with the play, and what a pick sized by X reads (`beginInPlayCostChoice`).
  const only = merged?.x === undefined ? onlyPayableX(entry, merged?.branch) : undefined;
  return only === undefined ? merged : { ...merged, x: only };
}

/** The X an either/or branch's cost (or the cost itself) can pay: `costXByBranch[branch]` when listed, else `costX`. */
function payableXs(entry: LegalAction, branch: number | undefined): readonly number[] {
  if (entry.costXByBranch && branch !== undefined) return entry.costXByBranch[branch] ?? [];
  // No branch named yet: the cost's own X (an either/or cost with its own outer `chooseX`), judged on the default branch.
  return entry.costX ?? [];
}

/** The one X the cost can pay on `branch`, or undefined when none or several can. */
function onlyPayableX(entry: LegalAction, branch: number | undefined): number | undefined {
  const named = branch ?? (entry.costBranches?.length === 1 ? entry.costBranches[0] : undefined);
  // With several branches and none named, the list is the default branch's: not the one the player will pay.
  if (entry.costXByBranch && named === undefined) return undefined;
  const xs = payableXs(entry, named);
  return xs.length === 1 ? xs[0] : undefined;
}

/**
 * A branch or counter-count prompt for this action, or null when there is nothing to ask: no `either`/"up to N"
 * cost at all, only one branch is payable right now, or the counter range has no real width (`min === max`, the
 * only case `legalActions` itself would already have answered unambiguously).
 */
export function costChoicePromptFor(
  state: GameState,
  deps: EngineDeps,
  entry: LegalAction,
  /**
   * What the payer has already answered. A cost can owe several answers (a branch, then a counter count, then X); the
   * next call skips each one already given, so the bar asks them in turn and the play is sent once all are in.
   * Engine-owned order: branch (it changes what the cost is), counter count, then X. `LegalAction.costX` is judged on
   * `example`'s picks: the first payable branch, with the most counters. The engine re-checks X when it pays, so an X
   * that branch cannot pay is refused there rather than guessed at here.
   */
  answered: CostSelection = {},
): CostChoicePrompt | null {
  if (answered.branch === undefined && entry.costBranches && entry.costBranches.length > 1) {
    const cost = actionAbilityCost(state, deps, entry.example.playerId, entry.action);
    const branches = cost?.either ?? [];
    const selfInstanceId = "instanceId" in entry.action ? entry.action.instanceId : null;
    const resolveContext = selfInstanceId
      ? { state, deps, selfInstanceId, controllerId: entry.example.playerId }
      : null;
    return {
      kind: "branch",
      options: entry.costBranches.map((branch) => ({
        branch,
        label: branches[branch]
          ? describeCost(branches[branch], resolveContext)
          : t("costChoice.cost.option", { number: branch + 1 }),
      })),
    };
  }
  if (answered.counters === undefined && entry.costCounters && entry.costCounters.min < entry.costCounters.max) {
    const cost = actionAbilityCost(state, deps, entry.example.playerId, entry.action);
    // `costCounters` spans every branch, but the engine reads counters only from the cost (or the branch) that has an
    // "up to" removal: a branch without one is paid with no count, so none is asked for it.
    const branch = answered.branch ?? (entry.costBranches?.length === 1 ? entry.costBranches[0] : undefined);
    const upTo =
      cost?.spendCounters?.upTo === true
        ? cost.spendCounters
        : branch !== undefined
          ? cost?.either?.[branch]?.spendCounters?.upTo === true
            ? cost.either[branch]!.spendCounters
            : undefined
          : cost?.either?.find((b) => b.spendCounters?.upTo === true)?.spendCounters;
    if (upTo) {
      return { kind: "counters", min: entry.costCounters.min, max: entry.costCounters.max, label: upTo.counterType };
    }
  }
  // "Deal X damage to a character you control →" (`LegalAction.costX`, #1172): asked whenever more than one X can be
  // paid, so the engine's default (the smallest) is never taken for the player. Only the payable values are offered:
  // the list can have gaps (an X that would ask for more than can be paid in between).
  // On an either/or cost the X is the answered branch's own (`costXByBranch`, review of PR #1204: a `chooseX` written
  // inside one branch, asked after the branch); with no list, or no branch known yet, the cost's own (`costX`).
  const xs = [
    ...payableXs(entry, answered.branch ?? (entry.costBranches?.length === 1 ? entry.costBranches[0] : undefined)),
  ].sort((a, b) => a - b);
  if (answered.x === undefined && xs.length > 1)
    return { kind: "counters", min: xs[0]!, max: xs[xs.length - 1]!, label: "X", selects: "x", values: xs };
  return null;
}

/**
 * A counter type as a player reads it: the engine's `allPurpose` is "all-purpose" ("genérico" in Spanish), and the
 * others are in the game log's words ("carga" for a Uses keyword's "charge"), or as the card data names them.
 */
const counterTypeName = (type: string): string =>
  type === "allPurpose" ? t("costChoice.counterTypes.allPurpose") : shownCounterName(type);

/** Every way of taking `amount` counters from what a card holds, `byType`, the card's own order kept. */
function counterSplits(
  byType: Readonly<Record<string, number>>,
  amount: number,
): readonly Readonly<Record<string, number>>[] {
  const types = Object.entries(byType);
  const splits: Record<string, number>[] = [];
  const walk = (index: number, left: number, taken: Record<string, number>): void => {
    if (index === types.length) {
      if (left === 0) splits.push(taken);
      return;
    }
    const [type, held] = types[index]!;
    for (let n = Math.min(held, left); n >= 0; n -= 1)
      walk(index + 1, left - n, n > 0 ? { ...taken, [type]: n } : taken);
  };
  walk(0, amount, {});
  return splits;
}

/**
 * The question a play or an ability use about to be sent still owes its payer: which counters its "remove a counter of
 * any type" cost takes, when its card holds more than one type and fewer go than it holds (Energy Surge on a Uses
 * upgrade with its last Uses counter and an all-purpose one: the Uses counter going discards it; RRG 1.8 "Uses",
 * p. 46). The engine says whether there is a choice (`anyCounterCostChoice`), with the command's own picks. Null when
 * there is none, or the command already names the types.
 */
export function counterTypesPromptFor(state: GameState, deps: EngineDeps, command: Command): CostChoicePrompt | null {
  if (command.type !== "useAbility" && command.type !== "playCard") return null;
  if (command.costSelection?.counterTypes !== undefined) return null;
  const source = command.cardInstanceId;
  const cost =
    command.type === "useAbility"
      ? deps.abilities[command.abilityId]?.cost
      : actionAbilityCost(state, deps, command.playerId, { kind: "playCard", instanceId: source }, command.abilityId);
  const choice = anyCounterCostChoice(
    state,
    deps,
    source,
    command.playerId,
    cost,
    command.costChoices ?? {},
    command.costSelection ?? {},
  );
  if (!choice) return null;
  const options = counterSplits(choice.byType, choice.amount).map((counterTypes) => ({
    counterTypes,
    label: Object.entries(counterTypes)
      .map(([type, n]) => t("costChoice.counterTypes.option", { count: n, type: counterTypeName(type) }))
      .join(" + "),
  }));
  return options.length > 1 ? { kind: "counterTypes", options } : null;
}

/** The command with the payer's answer to `counterTypesPromptFor` in its cost selection. */
export function withCounterTypes(command: Command, counterTypes: Readonly<Record<string, number>>): Command {
  if (command.type !== "useAbility" && command.type !== "playCard") return command;
  return { ...command, costSelection: { ...command.costSelection, counterTypes } };
}
