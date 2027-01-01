/**
 * "Why can't I use this?" for an in-play ability the engine refused (docs/phase7-wave10-client.md 5.3: New Labors of
 * Hercules "a Labor card is in play", "the Labor deck is empty"). The engine's refusal for a `useAbility` whose `while`
 * is not met is one sentence for every such ability ("that ability cannot be triggered: its condition is not met"), so on
 * its own it cannot say which part failed. This module asks the engine which: each clause of the ability's own `while`
 * is a count the engine's `resolveValue` reads (a query's matches, a separate deck's size), and the first clause whose
 * count is not what it needs is worded from its own data. Anything it cannot word keeps the engine's sentence.
 *
 * What is the client's: the glue (a count of 0 is "none", an "at least k" compares to k) and the wording of the shapes
 * the printed conditions use. What is the engine's: every number. A condition shape not listed here is never guessed at.
 * (Owed to the engine: exporting `evaluate`, or a per-clause refusal message, would let this glue go.)
 */
import {
  type AbilityDefinition,
  activeAbilityRefs,
  cardOf,
  cardsInPlay,
  controllerOf,
  matchesQuery,
  removalBlockOf,
  resolveValue,
  type EffectSpec,
  type EngineDeps,
  type GameState,
  inPlayCostCandidates,
  inPlayPicksOf,
  type InPlayCostMode,
  type InstanceId,
  noStatusRoomCause,
  type NoStatusRoomCause,
  type OptionUnavailableReason,
  type Predicate,
  type PlayerId,
  type PlayerRef,
  type TargetQuery,
  type UnavailableOptions,
  type ValueSpec,
} from "@mc/engine";
import type { AbilityId } from "@mc/content";
import type { CardLanguage } from "../art/card-language.js";
import { languageNow, t, type MessageKey } from "../i18n/translate.js";
import { cardWord, namingCardsAsWords } from "./log-words.js";
import { localizedFaceOf } from "./card-text.js";
import { cardName } from "./names-shown.js";
import { playerName } from "./names.js";
import { isDrawnStatus } from "./log-lines.js";
import { threatBlockedClause, type SchemeBlock } from "./threat-block.js";
import { localizedTraitOf } from "./trait-names.js";
import { cardNameResolverOf, localizedOptionLabel } from "./option-label-text.js";
import { localizedAbilityName } from "./printed-ability-name.js";

export { cardName };

/** A card named in a query, by its English name, as this notice shows it (Spanish when the table has it). */
function namedCard(state: GameState, name: string): string {
  const lang = languageNow();
  const card = Object.values(state.cardPool).find((c) => c.name === name);
  if (card && namingCardsAsWords()) return cardWord(card.id as string, name);
  return (card && localizedFaceOf(card.id as string, lang)?.n) || name;
}

/** The engine's refusal sentence for any ability whose condition is unmet: what a reason falls back to. */
export const CONDITION_UNMET = "its condition is not met";

type Query = { readonly trait?: string; readonly name?: string };

const titleCase = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

/** The article English puts before a word ("a Labor card", "an Avenger card"); the key suffix picks it (Spanish has one wording for both). */
const articleOf = (word: string): "a" | "an" => (/^[AEIOU]/i.test(word) ? "an" : "a");

/** A query's card as the sentences below word it: its displayed name or trait, and the key suffix of its shape. */
function queryCard(
  state: GameState,
  query: Query,
): { kind: "named" | "trait"; shown: string; article: "a" | "an" } | null {
  if (query.name) {
    const shown = namedCard(state, query.name);
    return { kind: "named", shown, article: articleOf(shown) };
  }
  if (query.trait) {
    const shown = traitWord(query.trait);
    return { kind: "trait", shown, article: articleOf(shown) };
  }
  return null;
}

/** A separate deck's name as the sentence shows it ("Labor" is "Trabajos" on the Spanish cards); unlisted ones stay as is. */
const DECK_WORDS: Readonly<Record<string, MessageKey>> = {
  Labor: "refusal.deck.Labor",
  Gift: "refusal.deck.Gift",
  Invocation: "refusal.deck.Invocation",
  Weather: "refusal.deck.Weather",
  Sense: "refusal.deck.Sense",
  Ninja: "refusal.deck.Ninja",
};
export const deckWord = (deck: string): string => (DECK_WORDS[deck] ? t(DECK_WORDS[deck]!) : deck);

/** The clauses of a `while`: an `and` is its parts, anything else is one clause. */
function clausesOf(predicate: Predicate): readonly Predicate[] {
  return predicate.kind === "and" ? predicate.of.flatMap(clausesOf) : [predicate];
}

/**
 * The resource spends one of which the controller must pay for this clause to hold: its own, or those of an `or` every
 * branch of which asks for one. None when there is another way to meet it, or when another player pays.
 */
function spendsOf(predicate: Predicate): readonly Predicate[] {
  if (predicate.kind === "canPayResources") return predicate.player.kind === "controller" ? [predicate] : [];
  if (predicate.kind === "and") return predicate.of.flatMap(spendsOf);
  if (predicate.kind !== "or") return [];
  const branches = predicate.of.map(spendsOf);
  return branches.every((spends) => spends.length > 0) ? branches.flat() : [];
}

/** The reason one clause fails, or null when it holds or cannot be worded. */
function failedClause(
  state: GameState,
  clause: Predicate,
  context: { selfInstanceId: InstanceId; controllerId: PlayerId; deps: EngineDeps },
): string | null {
  const read = (value: ValueSpec): number =>
    resolveValue(state, value, { ...context, event: null, bindings: {} }, context.deps);
  // "Spend 1 resource of any type" as a condition (Tic-Tac-Toe, `deadpool` 44057): said when none of its spends can be
  // paid. With one that can, what fails is another part of it, which is not worded.
  const spends = spendsOf(clause);
  const holds = (predicate: Predicate): boolean =>
    read({ kind: "conditional", if: predicate, then: { kind: "const", value: 1 }, else: { kind: "const", value: 0 } }) >
    0;
  if (spends.length > 0) return holds(clause) || spends.some(holds) ? null : t("refusal.reason.cannotPay");
  if (clause.kind === "not" && clause.of.kind === "exists") {
    const card = queryCard(state, clause.of.query as Query);
    if (!card) return null;
    const present = read({ kind: "count", query: clause.of.query });
    return present > 0 ? t(`refusal.inPlay.${card.kind}.${card.article}` as MessageKey, { shown: card.shown }) : null;
  }
  if (clause.kind === "exists") {
    const card = queryCard(state, clause.query as Query);
    if (!card) return null;
    return read({ kind: "count", query: clause.query }) > 0
      ? null
      : t(card.kind === "named" ? "refusal.noneNamed" : "refusal.noneTrait", { shown: card.shown });
  }
  if (clause.kind === "compare" && clause.op === "atLeast" && clause.right.kind === "const") {
    const have = read(clause.left);
    const need = clause.right.value;
    if (have >= need) return null;
    const left = clause.left;
    if (left.kind === "deckCount" && left.separateDeck) {
      const deck = deckWord(left.separateDeck);
      return have === 0 ? t("refusal.deckEmpty", { deck }) : t("refusal.deckOnly", { have, deck });
    }
  }
  return null;
}

/**
 * Why `abilityId` on `instanceId` was refused, in a few words: the failing clause of its `while` when it can be worded,
 * else `fallback` (the engine's own sentence, or `CONDITION_UNMET`).
 */
export function abilityRefusalReason(
  state: GameState,
  instanceId: InstanceId,
  controllerId: PlayerId,
  abilityId: AbilityId,
  deps: EngineDeps,
  fallback?: string,
): string {
  // Absent: the display default, in the player's language. A supplied sentence (the engine's own) is shown as given.
  const otherwise = fallback ?? t("refusal.reason.condition");
  const trigger = deps.abilities[abilityId]?.trigger as { readonly while?: Predicate } | undefined;
  if (!trigger?.while) return otherwise;
  for (const clause of clausesOf(trigger.while)) {
    const reason = failedClause(state, clause, { selfInstanceId: instanceId, controllerId, deps });
    if (reason) return reason;
  }
  return otherwise;
}

/** The noun for a query of one category the target wording knows ("ally"); any other query is not worded. */
const TARGET_NOUN: Readonly<Record<string, string>> = { ally: "ally", minion: "minion", support: "support" };

type TargetContext = { selfInstanceId: InstanceId; controllerId: PlayerId; deps: EngineDeps };

/**
 * Why a choice of target has nothing to choose, from the query's own data: "you control no ally", or, for a character
 * a status card cannot be placed on (`canTakeStatus`), "Jessica Jones is stalwart and cannot be confused" (RRG 1.8
 * "Stalwart", p. 40), "Jessica Jones is already confused" or "Jessica Jones cannot be confused". Null while the query
 * has a match, for any other blocker, or for a shape not listed.
 */
function noTargetClause(state: GameState, query: TargetQuery, context: TargetContext): string | null {
  const engineContext = { ...context, event: null, bindings: {} };
  const matches = (q: TargetQuery) => cardsInPlay(state).filter((id) => matchesQuery(state, id, q, engineContext));
  if (matches(query).length > 0) return null;
  const { canTakeStatus: status, ...rest } = query;
  if (status !== undefined) {
    const candidates = matches(rest);
    if (candidates.length === 0) return noMatchClause(rest);
    // Only a single candidate is named: with several, the first one's reason need not be every one's.
    if (candidates.length !== 1) return null;
    const blocked = candidates[0]!;
    const name = cardName(state, blocked);
    const cause = noStatusRoomCause(state, context.deps, blocked, status, context.selfInstanceId);
    return cause && isDrawnStatus(status) ? NO_ROOM_WORDS[cause](name, status) : null;
  }
  return noMatchClause(query);
}

type StatusWord = "confused" | "stunned" | "tough";
/** "Jessica Jones is stalwart and cannot be confused" (RRG 1.8 "Stalwart", p. 40). */
const stalwartWords = (name: string, status: StatusWord): string =>
  t("refusal.stalwart", { name, status: t(`refusal.status.${status}` as MessageKey) });

/** "Jessica Jones is already confused". */
const alreadyWords = (name: string, status: StatusWord): string =>
  t("refusal.already", { name, status: t(`refusal.status.${status}` as MessageKey) });

/** "Magneto cannot be confused" (`cannotHaveStatus`: Magneto's Helmet, `mut_gen` 32147). */
const cannotHaveWords = (name: string, status: StatusWord): string =>
  t("refusal.cannotHave", { name, status: t(`refusal.status.${status}` as MessageKey) });

const NO_ROOM_WORDS: Readonly<Record<NoStatusRoomCause, (name: string, status: StatusWord) => string>> = {
  stalwart: stalwartWords,
  statusHeld: alreadyWords,
  cannotHave: cannotHaveWords,
};

/** A trait as cards print it in a sentence: "Avenger", "X-Men", and an acronym ("S.H.I.E.L.D.") as it is. */
export const traitWord = (trait: string, lang: CardLanguage = languageNow()): string =>
  localizedTraitOf(trait, lang) ??
  (trait.includes(".")
    ? trait
    : trait.replace(/[A-Za-z]+/g, (word, at: number) =>
        at > 0 && SMALL_WORDS.has(word.toLowerCase()) ? word.toLowerCase() : titleCase(word),
      ));

/** Words a printed trait keeps lower case after its first ("Hero for Hire"). */
const SMALL_WORDS: ReadonlySet<string> = new Set(["for", "of", "the", "and"]);

/** A query's worded kind: "Avenger ally", whether it leaves out the ability's own card, and whose cards it reads. */
export interface QueryNoun {
  readonly noun: string;
  /** The noun with no trait ("ally") and the trait alone ("Avenger"; null for none), for a caller that words qualifiers. */
  readonly base: string;
  readonly trait: string | null;
  /** "Another Dora Milaje ally" (`not: { self: true }`, `self: false`, `excluding` the card itself). */
  readonly other: boolean;
  /** Any player's cards (no `controller`, or `"any"`), not only the payer's. */
  readonly anyone: boolean;
}

/**
 * The nouns for a query's categories, as a set: an ally, a support, a minion, and a hero or ally ("an X-Men
 * character": Serve and Protect `47029`, Stand Together `23034`, Spider-Man `27049`).
 */
function categoryNoun(categories: readonly string[]): string | undefined {
  if (categories.length === 1) return TARGET_NOUN[categories[0]!];
  const set = new Set(categories);
  const character = set.size === 2 && set.has("ally") && (set.has("identity") || set.has("hero"));
  return character ? "character" : undefined;
}

/**
 * The kind of card a query asks for, when it is one known noun (`categoryNoun`) with at most one trait and at most
 * "another" (`not: { self: true }`, `self: false`, `excluding` the ability's own card), of the payer's cards
 * (`controller: "you"`, or none for a cost's pick: `payer`, as a cost is paid with the payer's own cards) or anyone's
 * (none, or `"any"`); null for any other shape (the card itself, `self: true`; the card it is attached to,
 * `hostOfSelf`; a trait shared with someone; …), which is not worded.
 */
export function queryNounOf(query: TargetQuery, payer = false): QueryNoun | null {
  const noun = categoryNoun(query.categories ?? []);
  const not = query.not as { readonly self?: boolean } | undefined;
  const notSelf = not !== undefined && not.self === true && Object.keys(not).length === 1;
  const excludingSelf = (query.excluding as { readonly kind?: string } | undefined)?.kind === "self";
  const other = notSelf || query.self === false || excludingSelf;
  const known = Object.entries(query).every(
    ([key, value]) =>
      value === undefined ||
      key === "categories" ||
      key === "controller" ||
      key === "trait" ||
      (key === "not" && notSelf) ||
      (key === "self" && value === false) ||
      (key === "excluding" && excludingSelf),
  );
  const controller = query.controller;
  if (!noun || !known || (controller !== undefined && controller !== "you" && controller !== "any")) return null;
  const anyone = controller === "any" || (controller === undefined && !payer);
  const word = t(`refusal.noun.${noun}` as MessageKey);
  return {
    noun: query.trait ? t("refusal.noun.withTrait", { trait: traitWord(query.trait), noun: word }) : word,
    base: word,
    trait: query.trait ? traitWord(query.trait) : null,
    other,
    anyone,
  };
}

/**
 * "You control no ally", "you control no other Avenger ally", "there is no other Dora Milaje ally in play": what is
 * missing, from a query's shape alone (`queryNounOf`); null otherwise.
 */
export function noMatchClause(
  query: TargetQuery,
  /** A cost's pick: its cards are the payer's (`queryNounOf`), "ready" ones (`readiness`), "other" than the card. */
  pick: { readonly other: boolean; readonly readiness: "ready" | "exhausted" | "" } | null = null,
): string | null {
  const kind = queryNounOf(query, pick !== null);
  if (!kind) return null;
  // English puts the trait before the qualifiers ("other ready Avenger ally"); Spanish after ("otro aliado preparado
  // con el rasgo Vengador"), so the trait goes on last when the language's wording asks (`refusal.noun.traitLast`).
  const traitLast = kind.trait !== null && t("refusal.noun.traitLast") === "1";
  let noun = traitLast ? kind.base : kind.noun;
  if (pick?.readiness) noun = t(`refusal.noun.${pick.readiness}` as MessageKey, { noun });
  if (kind.other || pick?.other) noun = t("refusal.noun.other", { noun });
  if (traitLast) noun = t("refusal.noun.withTrait", { trait: kind.trait!, noun });
  return t(kind.anyone ? "refusal.noneInPlay" : "refusal.youControlNone", { noun });
}

/**
 * The query of the opening target choice among these effects, as the engine judges one (`isRequiredChoice` in its
 * target validity: not optional, not "up to", at least one), or null when the effects open with anything else.
 */
function firstTargetQuery(effects: readonly EffectSpec[]): TargetQuery | null {
  const first = effects[0];
  if (first?.kind !== "chooseTarget" || first.optional || first.upTo) return null;
  if (typeof first.count === "number" && first.count < 1) return null;
  return first.query;
}

/**
 * Why `abilityId` on `instanceId` has no valid target, in a few words, or null when it cannot be worded. A "Choose:"
 * ability names each option's missing target ("you control no ally, and Jessica Jones is stalwart and cannot be
 * confused": Work-Life Balance with Inspiring Pottery on her, #412); any other names its first choice of target. The
 * engine decided the refusal; this only reads which target was missing, and words nothing unless every part is worded.
 */
export function targetRefusalReason(
  state: GameState,
  instanceId: InstanceId,
  controllerId: PlayerId,
  abilityId: AbilityId,
  deps: EngineDeps,
): string | null {
  const definition = deps.abilities[abilityId];
  if (!definition) return null;
  const context = { selfInstanceId: instanceId, controllerId, deps };
  const effects = definition.effects.slice(definition.costEffects ?? 0);
  const choice = effects.find((effect) => effect.kind === "chooseOne");
  const branches = choice?.kind === "chooseOne" ? choice.options.map((option) => option.effects) : [effects];
  const clauses = branches.map((branch) => {
    const query = firstTargetQuery(branch);
    if (!query) return null;
    return noTargetClause(state, query, context) ?? removalBlockClause(state, branch, context, abilityId);
  });
  if (clauses.length === 0 || clauses.some((clause) => clause === null)) return null;
  return clauses.join(t("refusal.and"));
}

/** The `removeThreat` effect that acts on the card chosen into `slot`, anywhere in the ability's plain-data tree. */
function removalOfSlot(node: unknown, slot: string): Extract<EffectSpec, { kind: "removeThreat" }> | null {
  if (typeof node !== "object" || node === null) return null;
  const effect = node as Partial<Extract<EffectSpec, { kind: "removeThreat" }>>;
  const target = effect.target as { readonly kind?: string; readonly slot?: string } | undefined;
  if (effect.kind === "removeThreat" && target?.kind === "slot" && target.slot === slot)
    return effect as Extract<EffectSpec, { kind: "removeThreat" }>;
  for (const child of Object.values(node)) {
    const found = removalOfSlot(child, slot);
    if (found) return found;
  }
  return null;
}

/**
 * Why "remove threat from a scheme" has no scheme to choose although schemes are in play (Agent 13 `cap` 03002 under
 * Team Leader's crisis icon and Taunting Presence, #1298): every scheme the choice reads that holds threat is one this
 * removal cannot take, each named with the cards that stop it (`threatBlockedClause`). Each block is the engine's own
 * reading (`removalBlockOf`, the check behind a removal's target validity, which also skips a scheme with no threat);
 * null when any scheme is not blocked, and for a "(thwart)"-labeled ability, which the engine judges as a thwart.
 */
function removalBlockClause(
  state: GameState,
  effects: readonly EffectSpec[],
  context: TargetContext,
  abilityId: AbilityId,
): string | null {
  const first = effects[0];
  if (first?.kind !== "chooseTarget") return null;
  if (context.deps.abilities[abilityId]?.label?.includes("thwart")) return null;
  const removal = removalOfSlot(effects, first.slot);
  if (!removal) return null;
  const engineContext = { ...context, event: null, bindings: {} };
  const schemes = cardsInPlay(state).filter(
    (id) => matchesQuery(state, id, first.query, engineContext) && (state.instances[id]?.threat ?? 0) > 0,
  );
  if (schemes.length === 0) return null;
  const blocks: SchemeBlock[] = [];
  for (const schemeInstanceId of schemes) {
    const block = removalBlockOf(
      state,
      context.deps,
      schemeInstanceId,
      context.selfInstanceId,
      removal.ignoreCrisis === true,
      abilityId,
    );
    if (block === null) return null;
    blocks.push({ schemeInstanceId, ...block });
  }
  return threatBlockedClause(state, blocks);
}

/** The "choose one" whose option at `index` has this `label`, anywhere in the ability's plain-data tree. */
function chooseOneAt(node: unknown, index: number, label: string): Extract<EffectSpec, { kind: "chooseOne" }> | null {
  if (typeof node !== "object" || node === null) return null;
  const effect = node as Partial<Extract<EffectSpec, { kind: "chooseOne" }>>;
  if (effect.kind === "chooseOne" && effect.options?.[index]?.label === label)
    return effect as Extract<EffectSpec, { kind: "chooseOne" }>;
  for (const child of Object.values(node)) {
    const found = chooseOneAt(child, index, label);
    if (found) return found;
  }
  return null;
}

/**
 * An option's own unmet condition, in words, for the shapes printed conditions use; null for any other. "Remove 2 threat
 * from a scheme" while no scheme holds threat (Nick Fury `core` 01084) is "no scheme has threat on it".
 */
function conditionClause(
  state: GameState,
  condition: Predicate | undefined,
  chooser: { readonly id: PlayerId | null; readonly ref?: PlayerRef } = { id: null },
): string | null {
  // "Each player chooses to either place 2 threat here or deal 3 damage to their hero" (Under Attack 01151): the form of
  // the player choosing, named so a second player's log line says why only one option was left for them. Only when both
  // the chooser and the form's player are `thatPlayer`, the one case where they are the same player by construction. A
  // choice made by one player about another's form falls back to the generic words, and so does "you" on both: an
  // encounter card with no controller has its choice made by the first player while its "you" form names nobody.
  if (
    condition?.kind === "form" &&
    chooser.id !== null &&
    condition.player.kind === "scoped" &&
    chooser.ref?.kind === "scoped"
  )
    return t(condition.form === "hero" ? "refusal.notInHeroForm" : "refusal.notInAlterEgoForm", {
      name: playerName(state, chooser.id),
    });
  // "At least 1 card attached here" (Plot Convenience `deadpool` 44050: "Add 1 card attached here to your hand").
  if (
    condition?.kind === "compare" &&
    condition.op === "atLeast" &&
    condition.right.kind === "const" &&
    condition.right.value === 1 &&
    condition.left.kind === "count"
  ) {
    const counted = condition.left.query as TargetQuery & { readonly host?: { readonly kind?: string } };
    if (counted.host?.kind === "self" && Object.keys(counted).every((key) => key === "host" || key === "facedown"))
      return t("refusal.noAttached");
  }
  if (condition?.kind !== "exists") return null;
  const query = condition.query as TargetQuery;
  // An option offered only while a named card is in play (`inPlay(name)`): "Place 2 infamy counters on Criminal
  // Enterprise" once that card has flipped (Hired Gun `gob` 02007, #967).
  if (typeof query.name === "string" && Object.keys(query).length === 1)
    return t("refusal.notInPlay", { name: namedCard(state, query.name) });
  const categories = query.categories ?? [];
  if (
    categories.length === 1 &&
    categories[0] === "scheme" &&
    query.hasThreat === true &&
    Object.keys(query).length === 2
  )
    return t("refusal.noSchemeThreat");
  return null;
}

/** What each engine reason means, when nothing more specific can be said. */
const OPTION_REASON_WORDS: Readonly<Record<OptionUnavailableReason, MessageKey>> = {
  condition: "refusal.reason.condition",
  cannotChoose: "refusal.reason.cannotChoose",
  cannotPay: "refusal.reason.cannotPay",
  noTarget: "refusal.reason.noTarget",
};

/**
 * One line per option of a "choose one" that was not offered, and why (#412): "Confuse your identity → discard this card:
 * Jessica Jones is stalwart and cannot be confused". The engine names the rule that barred each option; for a missing
 * target this names which target, as `targetRefusalReason` does, and otherwise falls back to the rule in words.
 */
export function unavailableOptionReasons(
  state: GameState,
  unavailable: UnavailableOptions,
  deps: EngineDeps,
): { readonly index: number; readonly label: string; readonly why: string }[] {
  const definition = unavailable.abilityId ? deps.abilities[unavailable.abilityId] : undefined;
  const names = cardNameResolverOf(state);
  return unavailable.options.map(({ index, label, reason, missing }) => {
    let why: string | null = null;
    // A condition is worded from its own shape; a missing target from what the engine recorded when it barred the
    // option. Neither is re-judged against the state now, which a resumed game's log may read long after (#414 review).
    if (reason === "condition") {
      const choice = definition ? chooseOneAt(definition.effects, index, label) : null;
      why = conditionClause(state, choice?.options[index]?.condition, {
        id: unavailable.chooserId,
        ...(choice?.chooser ? { ref: choice.chooser } : {}),
      });
    }
    if (reason === "noTarget" && missing?.blocked) {
      const { instanceId, status, cause } = missing.blocked;
      const name = cardName(state, instanceId);
      why = isDrawnStatus(status) ? NO_ROOM_WORDS[cause](name, status) : null;
    } else if (reason === "noTarget" && missing?.target) {
      why = missing.target.canTakeStatus === undefined ? noMatchClause(missing.target) : null;
    }
    // The label is shown in the app language; the card script's English found its option above (#1560).
    return { index, label: localizedOptionLabel(label, undefined, names), why: why ?? t(OPTION_REASON_WORDS[reason]) };
  });
}

/** `unavailableOptionReasons` as one "label: why" line each, for the log. */
export const unavailableOptionLines = (state: GameState, unavailable: UnavailableOptions, deps: EngineDeps): string[] =>
  unavailableOptionReasons(state, unavailable, deps).map(({ label, why }) => `${label}: ${why}`);

/** How each kind of in-play cost pick words the card it needs ("no other ready Avenger ally"). */
const PICK_WORD: Partial<Record<InPlayCostMode, "ready" | "exhausted" | "">> = {
  exhaust: "ready",
  ready: "exhausted",
  return: "",
  discard: "",
};

/**
 * The cost's picks of cards in play this wording knows: "exhaust another Avenger ally you control →" (Iron Lad `cw`
 * 56052, #431), and likewise a ready, return or discard of the payer's cards of one noun with at most a trait
 * (`yourNounOf`). The picks never take the ability's own card (`AbilityCost.exhaustCards`), hence "other".
 */
function wordedPicks(cost: AbilityDefinition["cost"], state: GameState, instanceId: InstanceId, deps: EngineDeps) {
  const controllerId = controllerOf(state, instanceId);
  const context = { selfInstanceId: instanceId, controllerId, deps, event: null, bindings: {} };
  return inPlayPicksOf(cost).flatMap(({ mode, pick }) => {
    const readiness = PICK_WORD[mode];
    if (readiness === undefined || pick.min < 1) return [];
    // "Other" when the card itself is of that kind but cannot pay for its own ability (Iron Lad, an Avenger ally).
    const other = cardsInPlay(state).includes(instanceId) && matchesQuery(state, instanceId, pick.query, context);
    const clause = noMatchClause(pick.query, { other, readiness });
    return clause ? [{ mode, pick, clause }] : [];
  });
}

/** "You control no other ready Avenger ally" for a cost of one worded pick (`wordedPicks`); null for any other cost. */
function exhaustCostClause(
  cost: AbilityDefinition["cost"],
  state: GameState,
  instanceId: InstanceId,
  deps: EngineDeps,
): string | null {
  const picks = wordedPicks(cost, state, instanceId, deps);
  return picks.length === 1 && inPlayPicksOf(cost).length === 1 ? picks[0]!.clause : null;
}

/**
 * Inspect's "Right now" for a card in play whose own optional interrupt or response needs a card of a kind that is not
 * on the table: one to pay with ("exhaust another Avenger ally you control →", Iron Lad `cw` 56052, #431: "Interrupt
 * can't be used right now: you control no other ready Avenger ally"; any trait, and a ready, return or discard cost
 * too, `wordedPicks`) or one to choose ("choose an Avenger ally": "you control no Avenger ally"). Read from the
 * ability's shape and the cards in play before anything triggers it, for whoever controls the card; the cards that
 * could pay are the engine's own (`inPlayCostCandidates`).
 */
export function idleTriggerNotes(state: GameState, instanceId: InstanceId, deps: EngineDeps): string[] {
  const controllerId = controllerOf(state, instanceId);
  if (controllerId === null || !cardsInPlay(state).includes(instanceId)) return [];
  const context = { selfInstanceId: instanceId, controllerId, deps, event: null, bindings: {} };
  return activeAbilityRefs(state, instanceId, deps).flatMap((ref) => {
    const definition = deps.abilities[ref.id];
    const trigger = definition?.trigger;
    if (!trigger || (trigger.kind !== "interrupt" && trigger.kind !== "response") || trigger.forced) return [];
    const inPlay = cardsInPlay(state);
    // Counted by the engine's own list of cards that could pay (`inPlayCostCandidates`): yours, matching, able to.
    const short = wordedPicks(definition.cost, state, instanceId, deps).filter(
      ({ mode, pick }) => inPlayCostCandidates(state, deps, instanceId, controllerId, mode, pick).length < pick.min,
    );
    // "Choose an Avenger ally": its opening target choice, when none of the payer's cards fits it.
    const target = firstTargetQuery(definition.effects.slice(definition.costEffects ?? 0));
    const missing = target ? noMatchClause(target) : null;
    // Not for a trigger that brings a card into play: the card it answers can be the target ("ready an ally" after you
    // play one: Flight Squadron's granted response, `falcon` 53020).
    const on = (trigger.on as { readonly on?: string | readonly string[] }).on;
    const bringsCard = [on ?? []].flat().some((kind) => ENTERING.has(kind));
    const targetless =
      !bringsCard && target && missing && !inPlay.some((id) => matchesQuery(state, id, target, context))
        ? [missing]
        : [];
    const clauses = [...short.map(({ clause }) => clause), ...targetless];
    return clauses.length > 0
      ? [
          t("refusal.idle", {
            kind: t(`notice.timingCap.${trigger.kind}` as MessageKey),
            why: clauses.join(t("refusal.and")),
          }),
        ]
      : [];
  });
}

/** The events whose card arrives on the table: a target an ability answering one needs can be that card. */
const ENTERING: ReadonlySet<string> = new Set(["cardEntersPlay", "cardPlayed", "cardBeingPlayed"]);

/** What each `abilityNotOffered` reason means, when nothing more specific can be said. */
const UNOFFERED_WORDS: Readonly<Record<"noTarget" | "cannotPay", MessageKey>> = {
  noTarget: "refusal.reason.noTarget",
  cannotPay: "refusal.reason.cannotPay",
};

/**
 * Why an optional interrupt or response that answered what just happened was not offered (`abilityNotOffered`, #431),
 * in a few words: which target is missing (`targetRefusalReason`) or which part of the cost cannot be paid, else the
 * engine's reason in words. The engine decided; this only words it, from the ability's own data.
 */
export function unofferedReason(
  state: GameState,
  instanceId: InstanceId,
  controllerId: PlayerId,
  abilityId: AbilityId,
  reason: "noTarget" | "cannotPay",
  deps: EngineDeps,
): string {
  const specific =
    reason === "noTarget"
      ? targetRefusalReason(state, instanceId, controllerId, abilityId, deps)
      : reason === "cannotPay"
        ? exhaustCostClause(deps.abilities[abilityId]?.cost, state, instanceId, deps)
        : null;
  return specific ?? t(UNOFFERED_WORDS[reason]);
}

/** The ability's printed name ("New Labors of Hercules"), or "This ability" when the card does not print one. */
export function abilityNameOf(state: GameState, instanceId: InstanceId, abilityId: AbilityId): string {
  return printedAbilityLabel(state, instanceId, abilityId) ?? t("refusal.thisAbility");
}

/**
 * The ability's printed name, or null when the card prints none (the model keeps the absence; display words it). In the
 * card language where its printed text names it there ("Sentido arácnido", #1560), else as the English card prints it.
 */
export function printedAbilityLabel(state: GameState, instanceId: InstanceId, abilityId: AbilityId): string | null {
  const label = activeAbilityRefs(state, instanceId).find((ref) => ref.id === abilityId)?.label;
  if (label === undefined) return null;
  return localizedAbilityName(cardOf(state, instanceId), abilityId, label, languageNow()) ?? label;
}

/**
 * One refused ability, as the card's strip words it. A card's strip is a narrow column, so the line is "Can't use: a Labor
 * card is in play"; a card with several refused abilities names each ("New Labors of Hercules: a Labor card is in play").
 */
export function refusedAbilityLine(
  state: GameState,
  instanceId: InstanceId,
  controllerId: PlayerId,
  abilityId: AbilityId,
  deps: EngineDeps,
  named = false,
): string {
  const reason = abilityRefusalReason(state, instanceId, controllerId, abilityId, deps);
  return named ? `${abilityNameOf(state, instanceId, abilityId)}: ${reason}` : t("refusal.cantUse", { why: reason });
}
