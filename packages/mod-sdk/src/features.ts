import {
  CAMPAIGNS,
  ENGINE_ONLY_CAMPAIGN_EXAMPLES,
  ENGINE_ONLY_DSL_EXAMPLES,
  PLAYABLE_DEPS,
  campaignInstructionsOf,
} from "@mc/cards";
import type { AbilityRegistry, CampaignDefinition } from "@mc/engine";

/**
 * The DSL features a pack's abilities use (docs/custom-content-packs.md §6, §11.2): a deterministic, sorted list of
 * keys read off the plain-data `AbilityDefinition`s, so a client can compare a pack's `requires.dslFeatures` with its
 * own `SUPPORTED_DSL_FEATURES` before loading it.
 *
 * Key naming (`<category>:<name>`; literal values are never recorded, only kinds and field names):
 * - `trigger:<kind>`, `trigger-option:<key>` and `trigger-option:<key>.<field>`;
 * - `event:<name>`: an event kind an interrupt/response pattern listens for;
 * - `effect:<kind>` and `effect:<kind>.<field>`: an effect, found only in an effect slot (the ability's `effects`, an
 *   `if`'s `then`/`otherwise`, a `chooseOne` option's `effects`, a `sentence`/`forEachCard`/... `effects`, a
 *   `replaceTriggeringEvent`'s `with`, an `enemyScheme`'s `wouldPlaceThreat`);
 * - `effect:chooseOne.options.costEffects` / `.unlisted`: a later field of a `chooseOne` option; the released ones are
 *   not recorded;
 * - `cost:<key>` and `cost:<key>.<field>`, recursing into `either` and `conditional` branches;
 * - `rule:<kind>` and `rule:<kind>.<field>`: a rule a constant ability installs;
 * - `expr:<kind>` and `expr:<kind>.<field>`: any other discriminated object (a value, predicate, selector, amount);
 * - `pattern:<field>`: an `EventPattern` field added after the released baseline (`discardedByYou`, `paidUsing`,
 *   `fromPlayOf`), wherever the pattern sits (a trigger's `on`, an `anyOf` alternative, a delayed trigger);
 *   `pattern-result:<key>` a later result key in its `requireResults` / `resultsAtMost` (`damagedEnemies`);
 *   `pattern-number:<key>` / `pattern-is:<key>` a later event field in its `eventAtLeast` / `eventAtMost` / `eventIs`;
 *   `pattern-is:<key>.<value>` a later value of an enum-valued `eventIs` key (`how.handSize`). Only what came after
 *   the baseline is recorded (see `RELEASED_EVENT_PATTERN_FIELDS`). Event patterns are recognized by an `on` event
 *   kind (or list of them);
 * - `query:<field>`: a field of a `TargetQuery` (an object with no `kind` that holds a query field such as `categories`,
 *   `hasCounter` or `hasTaggedAbility`), wherever the query sits;
 * - `status:<name>`: a status card type added after the released baseline (`status:weakened`, `status:empowered`,
 *   #1827), wherever an effect, cost, rule, query, predicate, amount or event pattern names it;
 * - `ability:<key>` and `ability:<key>.<field>`: a top-level field of the definition other than trigger, cost and
 *   effects (`ability:limit`, `ability:label`, `ability:generates`, `ability:minX`, `ability:unlabeledAttack`).
 *
 * - A pack campaign's definitions add `campaign-graph:<kind>`, `campaign-field:<kind>`, `campaign-window:<window>`,
 *   `campaign:<kind>` and `campaign:<kind>.<field>` (every op, value, predicate, record write and policy object a step
 *   or policy holds); an in-game step's effects and a node's `scenarioRuleSpecs` are read like an ability's
 *   (`effect:*`, `rule:*`).
 *
 * - A pack's card data adds the `CARD_DATA_FEATURES` keys it uses (`card:<field>`, `identity:<field>`, `pack:<file>`,
 *   `scenario:<field>`): card, scenario and pack fields added after the released baseline that an older app would read
 *   past without a word.
 *
 * The `.<field>` keys make a field a client has never read (a new option on a known effect) a feature of its own,
 * so an old client refuses the pack instead of silently ignoring it.
 */
export function dslFeatures(
  registry: AbilityRegistry,
  campaigns: readonly CampaignDefinition[] = [],
  data: PackCardData = {},
): readonly string[] {
  const found = new Set<string>();
  for (const definition of Object.values(registry ?? {})) {
    if (isRecord(definition)) collectDefinition(definition, found);
  }
  for (const definition of campaigns) {
    if (isRecord(definition)) collectCampaign(definition as unknown as Record<string, Json>, found);
  }
  collectCardData(data, found);
  return [...found].sort();
}

/**
 * A pack's card data, as `dslFeatures` reads it: its cards, its identity printings (`data/printings.json`) and its
 * scenarios (`data/scenarios.json`).
 */
export interface PackCardData {
  readonly cards?: readonly unknown[];
  readonly printings?: readonly unknown[];
  readonly scenarios?: readonly unknown[];
  readonly encounterSets?: readonly unknown[];
  /** The pack's `campaigns/*.json` entries, read for `campaign-story:comic` and `campaign-story:translations`. */
  readonly campaigns?: readonly unknown[];
}

/**
 * The card-data keys: card and pack fields added after the released baseline (the batch 3 mod SDK work) that a
 * released app's content schema does not know and so would ignore, playing the pack wrongly instead of refusing it.
 * Every build that reads them supports them all, so `SUPPORTED_DSL_FEATURES` lists every one.
 * - `card:completionToCardText`: a main scheme stage that neither loses nor advances on its own (#1192);
 * - `card:limitedTo`: a pack's own limit on the decks a player card may go in (`PlayerCard.limitedTo`, #1443). An older
 *   app would offer the card to every deck;
 * - `identity:copyLimits`, `identity:alliesShareTrait`, `identity:offAspectAllowance.maxCardsPerAspect`: deckbuilding
 *   rules on an identity's `deckbuilding`;
 * - `identity:alternatePrintings`: an identity's own alternate printings (#1186);
 * - `identity:alternatePrintings.alterEgo`: a printing's paired alter-ego face (`IdentityPrinting.alterEgo`), on an
 *   identity's `alternatePrintings` or in the pack's `printings`;
 * - `pack:printings`: printings of identities the pack does not own (`PackContents.printings`, #1186);
 * - `scenario:setupVariants`: a scenario's optional setup variants (`Scenario.setupVariants`, #1194);
 * - `scenario:mainSchemeModularSets`: modular sets set aside with a main scheme (`Scenario.mainSchemeModularSets`,
 *   #1193). An older app sets the scenario up without them;
 * - `set:scenarioBound`: a pack encounter set kept out of every other scenario's modular picks
 *   (`EncounterSet.scenarioBound`, #1220). An older app would offer it as a modular set everywhere;
 * - `set:setAsideCardIds`: cards a pack encounter set sets aside when it is in the game (`EncounterSet.setAsideCardIds`,
 *   #1238). An older app would play the set without setting them aside;
 * - `campaign-story:comic`: a pack campaign's story told as comic pages (`PackCampaignStory.comic`, #1227). An older
 *   app would play the campaign without its pages;
 * - `campaign-story:translations`: a pack campaign's story in other languages (`PackCampaignStory.translations`,
 *   #1275). An older app would tell the story in English only;
 * - `keyword:<name>`: a keyword on a card or printing that is not in `RELEASED_KEYWORD_NAMES` (`keyword:focus`, #1169).
 *   A released app's content validation does not refuse an unknown keyword name on a card, it plays the card without it.
 */
export const CARD_DATA_FEATURES: readonly string[] = [
  "campaign-story:comic",
  "campaign-story:translations",
  "card:completionToCardText",
  "card:limitedTo",
  "keyword:focus",
  "identity:alliesShareTrait",
  "identity:alternatePrintings",
  "identity:alternatePrintings.alterEgo",
  "identity:copyLimits",
  "identity:offAspectAllowance.maxCardsPerAspect",
  "pack:printings",
  "scenario:mainSchemeModularSets",
  "scenario:setupVariants",
  "set:scenarioBound",
  "set:setAsideCardIds",
];

/**
 * The keyword names every released app knows (origin/main's `KNOWN_KEYWORD_NAMES` before the batch 3 mod SDK work),
 * frozen like `RELEASED_EVENT_PATTERN_FIELDS`. Add nothing here: a later keyword is recorded by leaving it out, and
 * listed in `CARD_DATA_FEATURES` so this build supports it.
 */
export const RELEASED_KEYWORD_NAMES: ReadonlySet<string> = new Set([
  "guard",
  "overkill",
  "peril",
  "quickstrike",
  "restricted",
  "retaliate",
  "surge",
  "toughness",
  "uses",
  "incite",
  "permanent",
  "piercing",
  "ranged",
  "setup",
  "villainous",
  "teamUp",
  "amplify",
  "hinder",
  "patrol",
  "stalwart",
  "victory",
  "alliance",
  "steady",
  "requirement",
  "temporary",
  "teamwork",
  "assault",
  "find",
  "vulnerable",
  "discount",
  "linked",
  "prerequisite",
  "starting",
  "form",
]);

/** `keyword:<name>` for each later keyword in any `keywords` list of a card or printing record (faces, stages too). */
function collectKeywords(value: Json, found: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) collectKeywords(item, found);
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, child] of Object.entries(value)) {
    if (key === "keywords" && Array.isArray(child)) {
      for (const keyword of child) {
        if (isRecord(keyword) && typeof keyword.name === "string" && !RELEASED_KEYWORD_NAMES.has(keyword.name))
          found.add(`keyword:${keyword.name}`);
      }
    }
    collectKeywords(child, found);
  }
}

function collectCardData(data: PackCardData, found: Set<string>): void {
  collectKeywords([data.cards ?? [], data.printings ?? []], found);
  for (const card of data.cards ?? []) {
    if (!isRecord(card)) continue;
    if (card.type === "main_scheme" && Array.isArray(card.stages)) {
      if (card.stages.some((stage) => isRecord(stage) && stage.completionToCardText !== undefined))
        found.add("card:completionToCardText");
    }
    if (card.limitedTo !== undefined) found.add("card:limitedTo");
    if (card.type !== "hero_identity") continue;
    if (card.alternatePrintings !== undefined) found.add("identity:alternatePrintings");
    const rules = card.deckbuilding;
    if (!isRecord(rules)) continue;
    if (rules.copyLimits !== undefined) found.add("identity:copyLimits");
    if (rules.alliesShareTrait !== undefined) found.add("identity:alliesShareTrait");
    if (isRecord(rules.offAspectAllowance) && rules.offAspectAllowance.maxCardsPerAspect !== undefined)
      found.add("identity:offAspectAllowance.maxCardsPerAspect");
  }
  if ((data.printings?.length ?? 0) > 0) found.add("pack:printings");
  const ownPrintings = (data.cards ?? []).flatMap((card) =>
    isRecord(card) && Array.isArray(card.alternatePrintings) ? card.alternatePrintings : [],
  );
  if ([...ownPrintings, ...(data.printings ?? [])].some((p) => isRecord(p) && p.alterEgo !== undefined))
    found.add("identity:alternatePrintings.alterEgo");
  for (const scenario of data.scenarios ?? []) {
    if (!isRecord(scenario)) continue;
    if (scenario.setupVariants !== undefined) found.add("scenario:setupVariants");
    if (scenario.mainSchemeModularSets !== undefined) found.add("scenario:mainSchemeModularSets");
  }
  for (const set of data.encounterSets ?? [])
    if (isRecord(set) && set.scenarioBound !== undefined) found.add("set:scenarioBound");
  for (const set of data.encounterSets ?? [])
    if (isRecord(set) && set.setAsideCardIds !== undefined) found.add("set:setAsideCardIds");
  for (const campaign of data.campaigns ?? [])
    if (isRecord(campaign) && isRecord(campaign.story) && campaign.story.comic !== undefined)
      found.add("campaign-story:comic");
  for (const campaign of data.campaigns ?? [])
    if (isRecord(campaign) && isRecord(campaign.story) && campaign.story.translations !== undefined)
      found.add("campaign-story:translations");
}

/** The definitions a pack's `campaigns/*.json` entries carry (`{ definition, ... }`); anything else is skipped. */
export function campaignDefinitionsOf(campaigns: readonly unknown[] | undefined): readonly CampaignDefinition[] {
  return (campaigns ?? []).flatMap((entry) =>
    isRecord(entry) && isRecord(entry.definition) ? [entry.definition as unknown as CampaignDefinition] : [],
  );
}

/** `campaign:<kind>` and `campaign:<kind>.<field>` for every discriminated object in a campaign step or policy. */
function collectCampaignExprs(value: Json, found: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) collectCampaignExprs(item, found);
    return;
  }
  if (!isRecord(value)) return;
  if (typeof value.kind === "string") {
    found.add(`campaign:${value.kind}`);
    recordFields(`campaign:${value.kind}`, value, found);
  }
  for (const child of Object.values(value)) collectCampaignExprs(child, found);
}

function collectCampaign(definition: Record<string, Json>, found: Set<string>): void {
  const graph = definition.graph;
  if (isRecord(graph) && typeof graph.kind === "string") found.add(`campaign-graph:${graph.kind}`);
  for (const field of Array.isArray(definition.logFields) ? definition.logFields : []) {
    if (isRecord(field) && isRecord(field.type) && typeof field.type.kind === "string")
      found.add(`campaign-field:${field.type.kind}`);
  }
  let instructions: readonly Json[] = [];
  try {
    instructions = campaignInstructionsOf(definition as unknown as CampaignDefinition);
  } catch {
    // A malformed definition: validatePack reports it; there is nothing more to read here.
  }
  for (const instruction of instructions) {
    if (!isRecord(instruction)) continue;
    collectCampaignExprs([instruction.when, instruction.whenModes], found);
    const step = instruction.step;
    if (!isRecord(step)) continue;
    if (step.kind === "inGame") {
      if (typeof step.window === "string") found.add(`campaign-window:${step.window}`);
      visit(step.effects, "effect", found);
    } else collectCampaignExprs(step, found);
  }
  const nodes = isRecord(graph) && Array.isArray(graph.nodes) ? graph.nodes : [];
  for (const node of nodes) {
    if (isRecord(node) && node.scenarioRuleSpecs !== undefined) visit(node.scenarioRuleSpecs, "rule", found);
  }
  collectCampaignExprs([definition.elimination, definition.loss], found);
}

type Json = unknown;
type Slot = "effect" | "rule" | "expr";
const isRecord = (value: Json): value is Record<string, Json> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isStringArray = (value: Json): value is readonly string[] =>
  Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "string");

/** The effect kinds that hold effect lists under keys other than `effects` (`nestedLists` in the DSL's validator). */
const EFFECT_SLOTS: Readonly<Record<string, readonly string[]>> = {
  if: ["then", "otherwise"],
  replaceTriggeringEvent: ["with"],
  enemyScheme: ["wouldPlaceThreat"],
};

/** What a child under `key` of a node of `kind` (in slot `slot`) is: an effect, a rule or any other expression. */
function slotFor(kind: string | undefined, slot: Slot, key: string): Slot {
  if (key === "effects") return "effect";
  if (key === "rules") return "rule";
  if (slot === "effect" && kind !== undefined && EFFECT_SLOTS[kind]?.includes(key)) return "effect";
  return "expr";
}

function collectDefinition(definition: Record<string, Json>, found: Set<string>): void {
  for (const [key, value] of Object.entries(definition)) {
    if (value === undefined) continue;
    if (key === "trigger") collectTrigger(value, found);
    else if (key === "cost") collectCost(value, found);
    else if (key === "effects") visit(value, "effect", found);
    else {
      found.add(`ability:${key}`);
      recordFields(`ability:${key}`, value, found);
      visit(value, slotFor(undefined, "expr", key), found);
    }
  }
}

/** `<prefix>.<field>` for each field of a plain-object value. */
function recordFields(prefix: string, value: Json, found: Set<string>, skip = "kind"): void {
  if (!isRecord(value)) return;
  for (const [field, child] of Object.entries(value)) {
    if (field !== skip && child !== undefined) found.add(`${prefix}.${field}`);
  }
}

/**
 * The later additions to `BasicPowerTerms` on `basicPowerBy` / `canUseBasicPower` (#1178), which `recordFields` does
 * not see one level down: `<prefix>.terms.noConsequentialDamage`, and `<prefix>.terms.character.query` for a character
 * named by a query rather than "identity". A build without them would make the power with any character and its
 * consequential damage, so a pack using them needs this one.
 */
function recordBasicPowerTerms(prefix: string, value: Record<string, Json>, found: Set<string>): void {
  const terms = value.terms;
  if (!isRecord(terms)) return;
  if (terms.noConsequentialDamage !== undefined) found.add(`${prefix}.terms.noConsequentialDamage`);
  if (isRecord(terms.character)) found.add(`${prefix}.terms.character.query`);
}

function collectTrigger(trigger: Json, found: Set<string>): void {
  if (!isRecord(trigger)) return;
  if (typeof trigger.kind === "string") found.add(`trigger:${trigger.kind}`);
  for (const [key, value] of Object.entries(trigger)) {
    if (key === "kind" || value === undefined) continue;
    if (key === "on") {
      visit(value, "expr", found, true);
      continue;
    }
    found.add(`trigger-option:${key}`);
    // A plain options object records its fields; a discriminated value (a `while` predicate, a value) is walked as an
    // expression below, so its own fields (`canPlayFromHand.filter`) are `expr:` keys, never trigger options.
    if (!(isRecord(value) && typeof value.kind === "string")) recordFields(`trigger-option:${key}`, value, found);
    visit(value, slotFor(undefined, "expr", key), found);
  }
}

function collectCost(cost: Json, found: Set<string>): void {
  if (!isRecord(cost)) return;
  for (const [key, value] of Object.entries(cost)) {
    if (value === undefined) continue;
    found.add(`cost:${key}`);
    if (key === "either" && Array.isArray(value)) {
      for (const branch of value) collectCost(branch, found);
    } else if (key === "conditional" && isRecord(value)) {
      collectCost(value.then, found);
      collectCost(value.else, found);
      const { then: _then, else: _else, ...rest } = value;
      recordFields("cost:conditional", rest, found);
      visit(rest, "expr", found);
    } else {
      recordFields(`cost:${key}`, value, found);
      visit(value, "expr", found);
    }
  }
}

/**
 * Every field of the engine's `TargetQuery` (`packages/engine/src/spec.ts`; `features.test.ts` checks this list against the
 * interface). A query has no `kind`, so the walk recognizes one by its fields and records `query:<field>` for each.
 */
export const TARGET_QUERY_FIELDS: readonly string[] = [
  "categories",
  "inScenarioPlayArea",
  "anyGameArea",
  "controller",
  "engagedWith",
  "trait",
  "withoutTrait",
  "anyTrait",
  "withKeyword",
  "withoutKeyword",
  "keywordNotFromSelf",
  "anyOf",
  "not",
  "cardTypeIs",
  "playerSideScheme",
  "accusation",
  "chosenVillain",
  "name",
  "printedId",
  "hostOfSelf",
  "host",
  "hasAttachment",
  "canHaveAttached",
  "canAttachTo",
  "canAttachToCategory",
  "canEnterPlay",
  "canEnterPlayControllerStated",
  "canFlip",
  "facedown",
  "flipped",
  "starIcon",
  "boostCard",
  "printsBoostAbility",
  "unique",
  "printedResource",
  "anyPrintedResource",
  "printedResourceNamed",
  "owner",
  "aspect",
  "anyAspect",
  "exhausted",
  "defeated",
  "hasThreat",
  "hasCounter",
  "hasAccelerationToken",
  "damaged",
  "hasStatus",
  "hasStatusTrait",
  "hasAnyStatus",
  "canTakeStatus",
  "self",
  "maxPrintedHp",
  "statCompare",
  "rankedBy",
  "remainingHpCompare",
  "maxPrintedCost",
  "minPrintedCost",
  "attackableBy",
  "canTakeAttackInProgress",
  "canTakeEnemyAttackInProgress",
  "canAttackOneOf",
  "excludeSlots",
  "excluding",
  "inSlot",
  "controlledBy",
  "extensionOf",
  "actsFor",
  "engagedWithPlayer",
  "inPlayAreaOf",
  "inHandOf",
  "choosableToDiscard",
  "signatureSideScheme",
  "identitySetOf",
  "nemesisMinionOf",
  "obligationOf",
  "nemesisSideSchemeOf",
  "nemesisSetOf",
  "sharesTraitWith",
  "sharesTraitWithHeroOf",
  "sharesTitleWith",
  "otherFaceOf",
  "encounterSetOf",
  "scenarioSpecific",
  "inEncounterSet",
  "inCampaignLogField",
  "titled",
  "identitySetTitled",
  "sameClassificationAs",
  "classification",
  "printedForm",
  "abilityTiming",
  "printsAbility",
  "hasTaggedAbility",
];
/** Fields other objects use too (a keyword's `name`, a pattern's `anyOf`): they do not make an object a query alone. */
const SHARED_QUERY_FIELDS = new Set([
  "name",
  "trait",
  "aspect",
  "self",
  "owner",
  "host",
  "unique",
  "exhausted",
  "facedown",
  "flipped",
  "damaged",
  "controller",
  "not",
  "anyOf",
  "inSlot",
  "excluding",
  "titled",
  "anyTrait",
  "classification",
  "printedForm",
]);
/**
 * Every field of the engine's `EventPattern` (`packages/engine/src/abilities.ts`; `features.test.ts` checks this list
 * against the interface). `on` is the event kind (`event:<name>`) and is not recorded as a field.
 */
export const EVENT_PATTERN_FIELDS: readonly string[] = [
  "on",
  "together",
  "selfIs",
  "playerIs",
  "usesAttackedPlayer",
  "youAreIdentity",
  "targetIs",
  "sourceIs",
  "subjectIs",
  "fromAttack",
  "consequential",
  "indirect",
  "requireResults",
  "resultsAtMost",
  "attackKind",
  "sourceAbility",
  "attackHas",
  "activation",
  "eventAtLeast",
  "eventAtMost",
  "removesLastThreat",
  "removalWillApply",
  "eventIs",
  "targetHadAttachment",
  "grantsTrait",
  "grantedToIs",
  "playerIn",
  "anyOf",
  "playedVia",
  "notPlayedVia",
  "playedFromHand",
  "paidUsing",
  "paidAmountOf",
  "fromPlayOf",
  "discardedByYou",
  "alreadyHasStatus",
  "hostIs",
];
const PATTERN_FIELD_SET = new Set(EVENT_PATTERN_FIELDS);

/**
 * The pattern vocabulary every released app already reads (origin/main's `EventPattern` before the batch 3 mod SDK
 * work), frozen. Released apps' `SUPPORTED_DSL_FEATURES` have no `pattern*:` keys at all, and `loadPackRuntime`
 * refuses a key it does not list, so recording a key for a field those apps handle would get every existing pack
 * rebuilt with this SDK refused by every installed app. Only what came later is recorded: a field, result key, event
 * field or enum value an older engine would silently ignore (the trigger would then never fire, or fire too often).
 * Add nothing here: a later addition is recorded by leaving it out, and listed in `ADDED_*` below if it is a key of
 * an open map.
 */
export const RELEASED_EVENT_PATTERN_FIELDS: ReadonlySet<string> = new Set([
  "on",
  "together",
  "selfIs",
  "playerIs",
  "usesAttackedPlayer",
  "youAreIdentity",
  "targetIs",
  "sourceIs",
  "subjectIs",
  "fromAttack",
  "consequential",
  "indirect",
  "requireResults",
  "resultsAtMost",
  "attackKind",
  "sourceAbility",
  "attackHas",
  "activation",
  "eventAtLeast",
  "eventAtMost",
  "removesLastThreat",
  "removalWillApply",
  "eventIs",
  "targetHadAttachment",
  "grantsTrait",
  "grantedToIs",
  "playerIn",
  "anyOf",
  "playedVia",
  "notPlayedVia",
  "playedFromHand",
]);

/**
 * `requireResults` / `resultsAtMost` and `eventAtLeast` / `eventAtMost` / `eventIs` are open maps the engine reads by
 * name (an event's `results[key]`, the event's own field `key`), so a released app reads every key its engine
 * records; there is no closed baseline to freeze. These are the keys recorded since: result keys of a played event
 * (#1202, #1203) and event fields added to events released apps already announce (`dealDamage.prevented`,
 * `cardLeavesPlay.discardedBy`, `cardLeavesPlay.attachedTo`). A new event kind's own fields need no entry:
 * `event:<kind>` already gates them.
 */
const ADDED_RESULT_KEYS = new Set(["damagedEnemies", "threatRemovedFromSchemes"]);
const ADDED_EVENT_KEYS = new Set(["prevented", "discardedBy", "attachedTo"]);

/**
 * The `eventIs` keys whose values are a closed set of engine-defined strings, with the values released apps know
 * (`how` on `cardDiscardedFromHand`: effect | cost; `handSize` came later, #1176). A value outside the set is recorded
 * (`pattern-is:how.handSize`). Every other key's values are open (a card name, a counter type, an ability id).
 */
const RELEASED_ENUM_EVENT_IS_VALUES: Readonly<Record<string, ReadonlySet<string>>> = {
  how: new Set(["effect", "cost"]),
};

/**
 * The lasting grants whose `until` (`LastingGrantUntil`) took a value after the released baseline: `"whileInPlay"`,
 * a grant that lasts while its card stays in play (Subterranean Packbeast, community pack `ff-mole-man-dh`; #1213). A
 * released engine reads an unknown `until` as a clock that never strikes, so the grant would never end; the value is
 * recorded as `<slot>:<kind>.until.<value>` (`effect:modifyStatUntil.until.whileInPlay`).
 */
const ADDED_GRANT_UNTIL_VALUES: Readonly<Record<string, ReadonlySet<string>>> = {
  modifyStatUntil: new Set(["whileInPlay"]),
  grantKeywordUntil: new Set(["whileInPlay"]),
  grantTraitUntil: new Set(["whileInPlay"]),
};

/**
 * Other string-valued effect fields that took a value after the released baseline, recorded the same way as
 * `<slot>:<kind>.<field>.<value>` (community pack `mephisto-nep` 1.2.6; #1552):
 * - `putIntoPlayFacedown.from: "encounterDiscard"`: a released engine reads an unknown `from` as the player's deck, so
 *   it would put the wrong card into play;
 * - `to: "encounterDiscardBottom"` (`CardDestination`), wherever a destination is taken: `moveCards.to`,
 *   `findCard.to`, `setDefeatDestination.to` and the rule `defeatDestination.to` (`rule:defeatDestination.…` in a
 *   constant ability, `expr:defeatDestination.…` under an `applyRuleUntil`): a released engine has no zone for it and
 *   would move nothing or fail, which on a defeat leaves the defeated card in play.
 *
 * `discardFromPlay.insteadTo` takes the same destination but is not listed: it is the engine's own ally and minion
 * defeat, which no base card or `ENGINE_ONLY_DSL_EXAMPLES` writes, so `effect:discardFromPlay.insteadTo` is outside
 * `SUPPORTED_DSL_FEATURES` and a pack that writes it is refused by every app, this one included. List its value here
 * if a base card or example ever uses the field.
 *
 * The map is keyed by kind alone; the slot the object sits in (`effect`, `rule`, `expr`) prefixes the key.
 *
 * A pack that only listens with `on.discardedFromEncounterDeck()` and reads "you" or `eventPlayer` on that event, with
 * none of these values, records no new key and loads on an older app, where that event names no player, so "you" there
 * is null (the event's `resolvingPlayerId` came with #1552).
 */
const ADDED_EFFECT_FIELD_VALUES: Readonly<Record<string, Readonly<Record<string, ReadonlySet<string>>>>> = {
  putIntoPlayFacedown: { from: new Set(["encounterDiscard"]) },
  moveCards: { to: new Set(["encounterDiscardBottom"]) },
  findCard: { to: new Set(["encounterDiscardBottom"]) },
  setDefeatDestination: { to: new Set(["encounterDiscardBottom"]) },
  defeatDestination: { to: new Set(["encounterDiscardBottom"]) },
};

/**
 * The status card types added after the released baseline (Core 2 preview, #1827), and the fields a definition names a
 * status in. A released engine would keep a count nothing reads, so the card would do nothing; `status:<name>` has it
 * refuse the pack instead. Only these fields: a counter type or a card that happens to be called "weakened" is neither.
 */
const ADDED_STATUSES: ReadonlySet<string> = new Set(["weakened", "empowered"]);
const STATUS_FIELDS = ["status", "statuses", "replacing", "what", "hasStatus", "canTakeStatus"] as const;

function recordStatuses(value: Record<string, Json>, found: Set<string>): void {
  for (const field of STATUS_FIELDS) {
    const named = value[field];
    for (const one of Array.isArray(named) ? named : [named])
      if (typeof one === "string" && ADDED_STATUSES.has(one)) found.add(`status:${one}`);
  }
}

/** The `pattern*:` keys for one event pattern: only what came after the released baseline (see `dslFeatures`). */
function recordPatternFields(pattern: Record<string, Json>, found: Set<string>): void {
  for (const [field, value] of Object.entries(pattern)) {
    if (value === undefined) continue;
    if (!RELEASED_EVENT_PATTERN_FIELDS.has(field)) {
      if (PATTERN_FIELD_SET.has(field)) found.add(`pattern:${field}`);
      continue;
    }
    if (!isRecord(value)) continue;
    if (field === "requireResults" || field === "resultsAtMost") {
      for (const key of Object.keys(value)) if (ADDED_RESULT_KEYS.has(key)) found.add(`pattern-result:${key}`);
    } else if (field === "eventAtLeast" || field === "eventAtMost") {
      for (const key of Object.keys(value)) if (ADDED_EVENT_KEYS.has(key)) found.add(`pattern-number:${key}`);
    } else if (field === "eventIs") {
      for (const [key, expected] of Object.entries(value)) {
        if (ADDED_EVENT_KEYS.has(key)) found.add(`pattern-is:${key}`);
        const released = RELEASED_ENUM_EVENT_IS_VALUES[key];
        if (released === undefined) continue;
        for (const one of Array.isArray(expected) ? expected : [expected])
          if (typeof one === "string" && !released.has(one)) found.add(`pattern-is:${key}.${one}`);
      }
    }
  }
}

/**
 * A pattern's open maps (`requireResults`, `resultsAtMost`, `eventAtLeast`, `eventAtMost`, `eventIs`): maps from a
 * result or event field name to a number or string, read by `recordPatternFields`. They are not queries, but SDK 1.8.0
 * and earlier walked them like any object, so a map with a key named like a query field recorded `query:<key>`
 * (`eventIs: { abilityTiming: "action" }` in Namor, `namor-ody` 0.1.3), and published packs list those keys. The walk
 * keeps that reading for the query fields released by then and no later ones: once `defeated` became a query field
 * (#1547), `requireResults: { defeated: 1 }` recorded `query:defeated`, and every published pack that waits on a
 * defeat (Carnage, Mephisto, Throg) failed its `requires.dslFeatures` check and would not load.
 */
const PATTERN_OPEN_MAPS = new Set(["requireResults", "resultsAtMost", "eventAtLeast", "eventAtMost", "eventIs"]);

/**
 * The `TargetQuery` fields added after SDK 1.8.0. A pattern's open map never records these (see `PATTERN_OPEN_MAPS`).
 * Add every new query field here as well as to `TARGET_QUERY_FIELDS`; `features.test.ts` fails until you do.
 */
export const QUERY_FIELDS_ADDED_AFTER_SDK_1_8_0: readonly string[] = ["defeated", "hasStatusTrait"];

const QUERY_FIELD_SET = new Set(TARGET_QUERY_FIELDS);
const RELEASED_OPEN_MAP_QUERY_FIELD_SET = new Set(
  TARGET_QUERY_FIELDS.filter((field) => !QUERY_FIELDS_ADDED_AFTER_SDK_1_8_0.includes(field)),
);

/** `query:<field>` for each `TargetQuery` field on a kind-less object that is recognizably a query. */
function recordQueryFields(
  value: Record<string, Json>,
  found: Set<string>,
  fields: ReadonlySet<string> = QUERY_FIELD_SET,
): void {
  if (typeof value.kind === "string") return;
  const own = Object.keys(value).filter((key) => value[key] !== undefined && fields.has(key));
  if (!own.some((key) => !SHARED_QUERY_FIELDS.has(key))) return;
  for (const key of own) found.add(`query:${key}`);
  recordRankedByOptions(value.rankedBy, found);
}

/**
 * A `rankedBy`'s later options (#1223): `query:rankedBy.per` (one ranked card per engaged player) and
 * `query:rankedBy.stat.remainingHp` (ranked by remaining hit points). A released engine reads an unknown stat as no
 * stat, so the query would match nothing, and ignores `per`, so it would give one card in all instead of one per player.
 */
function recordRankedByOptions(rankedBy: Json | undefined, found: Set<string>): void {
  if (!isRecord(rankedBy)) return;
  if (rankedBy.per !== undefined) found.add("query:rankedBy.per");
  if (rankedBy.stat === "remainingHp") found.add("query:rankedBy.stat.remainingHp");
}

function visit(value: Json, slot: Slot, found: Set<string>, isPattern = false): void {
  if (Array.isArray(value)) {
    for (const item of value) visit(item, slot, found, isPattern);
    return;
  }
  if (!isRecord(value)) return;
  const kind = typeof value.kind === "string" ? value.kind : undefined;
  recordQueryFields(value, found);
  recordStatuses(value, found);
  if (kind !== undefined) {
    found.add(`${slot}:${kind}`);
    recordFields(`${slot}:${kind}`, value, found);
    if (kind === "basicPowerBy" || kind === "canUseBasicPower") recordBasicPowerTerms(`${slot}:${kind}`, value, found);
    if (kind === "chooseOne" && Array.isArray(value.options)) {
      // An option's later fields: a build without them would offer the option and take its cost for nothing (#1461), or
      // list it as unavailable (#1827).
      for (const field of ["costEffects", "unlisted"])
        if (value.options.some((option) => isRecord(option) && option[field] !== undefined))
          found.add(`${slot}:chooseOne.options.${field}`);
    }
    const until = value.until;
    if (typeof until === "string" && ADDED_GRANT_UNTIL_VALUES[kind]?.has(until))
      found.add(`${slot}:${kind}.until.${until}`);
    for (const [field, values] of Object.entries(ADDED_EFFECT_FIELD_VALUES[kind] ?? {})) {
      const one = value[field];
      if (typeof one === "string" && values.has(one)) found.add(`${slot}:${kind}.${field}.${one}`);
    }
  }
  // An event pattern: `{ on: "dealDamage" | ["enemyScheme", ...], ... }`, nested in `anyOf`.
  const on = value.on;
  const hearsEvents = (isPattern || kind === undefined) && (typeof on === "string" || isStringArray(on));
  if (hearsEvents) {
    for (const event of typeof on === "string" ? [on] : (on as readonly string[])) found.add(`event:${event}`);
    recordPatternFields(value, found);
  }
  for (const [childKey, child] of Object.entries(value)) {
    if (hearsEvents && childKey === "on") continue;
    if (hearsEvents && PATTERN_OPEN_MAPS.has(childKey)) {
      // Its values are numbers and strings, so there is nothing below it to walk.
      if (isRecord(child)) {
        recordQueryFields(child, found, RELEASED_OPEN_MAP_QUERY_FIELD_SET);
        recordStatuses(child, found);
      }
      continue;
    }
    visit(child, slotFor(kind, slot, childKey), found, childKey === "anyOf");
  }
}

/**
 * The `trigger-option:<option>.<field>` keys that released SDKs (1.3.0 and earlier) recorded for a trigger option
 * holding a discriminated value (a `while` / `when` / `playOnlyIf` predicate, a `handGenerates` amount, a
 * `triggerableBy` selector), frozen: v1.3.0's `SUPPORTED_DSL_FEATURES` less the 1.4.0 one (#1259). SDK 1.4.0 (#1232)
 * walks such a value as an expression only, so it no longer records them, but packs built with 1.3.0 list them in
 * `requires.dslFeatures`, and an app that dropped them refused those packs. The fields are the same ones the
 * value's `expr:<kind>.<field>` keys name, which this build reads. Add nothing here: new builds never record these.
 */
export const RELEASED_TRIGGER_OPTION_FIELD_KEYS: readonly string[] = [
  "trigger-option:handGenerates.max",
  "trigger-option:handGenerates.per",
  "trigger-option:handGenerates.resource",
  "trigger-option:playOnlyIf.form",
  "trigger-option:playOnlyIf.formType",
  "trigger-option:playOnlyIf.left",
  "trigger-option:playOnlyIf.name",
  "trigger-option:playOnlyIf.of",
  "trigger-option:playOnlyIf.op",
  "trigger-option:playOnlyIf.player",
  "trigger-option:playOnlyIf.query",
  "trigger-option:playOnlyIf.ref",
  "trigger-option:playOnlyIf.right",
  "trigger-option:playOnlyIf.trait",
  "trigger-option:triggerableBy.predicate",
  "trigger-option:triggerableBy.target",
  "trigger-option:when.left",
  "trigger-option:when.of",
  "trigger-option:when.op",
  "trigger-option:when.right",
  "trigger-option:while.active",
  "trigger-option:while.amount",
  "trigger-option:while.anywhere",
  "trigger-option:while.atLeast",
  "trigger-option:while.byCategory",
  "trigger-option:while.counterType",
  "trigger-option:while.defender",
  "trigger-option:while.form",
  "trigger-option:while.formType",
  "trigger-option:while.key",
  "trigger-option:while.left",
  "trigger-option:while.name",
  "trigger-option:while.of",
  "trigger-option:while.op",
  "trigger-option:while.phase",
  "trigger-option:while.player",
  "trigger-option:while.powers",
  "trigger-option:while.query",
  "trigger-option:while.ref",
  "trigger-option:while.right",
  "trigger-option:while.scheme",
  "trigger-option:while.status",
  "trigger-option:while.target",
  "trigger-option:while.terms",
  "trigger-option:while.trait",
];

/**
 * Every feature this build of the game's own scripts use: the walk over the whole playable registry. A pack whose
 * `requires.dslFeatures` has a key outside this list is refused as "needs an app update" (§6). The engine's types
 * are erased at runtime, so this is what the base game exercises rather than every discriminant the types allow; a
 * new primitive a pack needs and no base card uses has to ship with a base card or an example definition in
 * `@mc/cards`' `ENGINE_ONLY_DSL_EXAMPLES`, which is walked with the registry.
 */
export const SUPPORTED_DSL_FEATURES: readonly string[] = [
  ...new Set([
    ...dslFeatures({ ...PLAYABLE_DEPS.abilities, ...ENGINE_ONLY_DSL_EXAMPLES }, [
      ...Object.values(CAMPAIGNS),
      ...ENGINE_ONLY_CAMPAIGN_EXAMPLES,
    ]),
    ...CARD_DATA_FEATURES,
    ...RELEASED_TRIGGER_OPTION_FIELD_KEYS,
  ]),
].sort();
