/**
 * What an ally's ability looks for that the deck it sits in does not give it (issues #1827, #1664): Honey Badger in a
 * Nebula deck readies X-23, who isn't there. Read from the ally's ability definitions (the data the game itself runs),
 * so a new card or a community pack's card is covered with no list to keep. Only a note: nothing here decides legality.
 *
 * The rule: a missing note is fine, a wrong one is not. So this reads only the shapes it names (`conditionAsks`,
 * `effectAsks`, `workAsks` for the places an ask can sit, `queryAsks` for the query fields) and says nothing about any
 * other: no amounts, no negations, no `anyOf`, no unknown kind or field. What gives a trait is the other way round: a
 * grant it can't read counts as giving the trait. An unusual card that gets no note is no bug; don't add a shape for it
 * unless an official card needs it.
 */
import {
  withIdentityPrinting,
  type AnyCard,
  type CardId,
  type Deck,
  type HeroIdentityCard,
  type KeywordInstance,
} from "@mc/content";
import {
  abilityRefsOf,
  cardTitledAs,
  deckLiftHas,
  heroFacesOf,
  identityCardTitledAs,
  isPlayerCardType,
  type AbilityDefinition,
  type AbilityRegistry,
  type DeckLiftSettings,
  type EffectSpec,
  type Predicate,
  type TargetQuery,
  type TargetRef,
} from "@mc/engine";
import { plannedCameoAlly } from "./cameo.js";

/**
 * - `character`: a hero by title ("ready X-23"); a hero or ally of that title at the table will do.
 * - `card`: a card by title ("Phoenix Force", "Surveillance Team").
 * - `identity`: the text asks what "you" are (Psylocke: Angel or Archangel).
 * - `identityTrait`: the text asks for a trait of your identity (Ant-Man: Giant or Tiny).
 * - `form`: the text asks for a form card of yours, by name (Vivian: Intangible) or by type (Blue Marvel: energy).
 * - `ownCards`: your own cards of a hero or trait ("a Valkyrie card", "play only if you control a Web-Warrior card").
 */
export type AllyNeedKind = "character" | "card" | "identity" | "identityTrait" | "form" | "ownCards";

export interface AllyNeed {
  readonly kind: AllyNeedKind;
  /** As the ability names them, in English: any one of them would do. */
  readonly names: readonly string[];
  /** What the names are: printed titles, traits (upper case, as the data holds them) or a form's type. */
  readonly as: "title" | "trait" | "formType";
  /** The ally cannot be played without it; else only the part of its text that names it does nothing. */
  readonly toPlay: boolean;
}

/** One thing an ability definition asks for. */
interface Ask {
  readonly want: "title" | "trait" | "set" | "identity" | "identityTrait" | "form" | "formType" | "cardId";
  readonly names: readonly string[];
  /** The type of the form a `form` names. */
  readonly formType?: string;
  readonly categories?: Categories;
  /** Only cards of your own will do, not another player's. */
  readonly yours?: boolean;
  /** The ally itself does not count. */
  readonly another?: boolean;
}
/** Asks any one of which will do. */
type AnyOf = readonly Ask[];
type Asks = readonly AnyOf[];
type Categories = readonly string[] | undefined;

/** "You": the identity of the ability's own controller, not the attacked player's or the villain. */
const isYou = (ref: TargetRef): boolean => ref.kind === "identityOf" && ref.player.kind === "controller";

const IDENTITY_CATEGORIES: ReadonlySet<string> = new Set(["identity", "hero", "alterEgo", "character"]);
const takesIdentity = (categories: Categories): boolean =>
  !categories || categories.some((category) => IDENTITY_CATEGORIES.has(category));
/** Whether a card of a deck is one of `categories`. */
const fits = (card: AnyCard, categories: Categories): boolean =>
  !categories || categories.includes(card.type) || (card.type === "ally" && categories.includes("character"));
/** What only a player has. */
const PLAYER_CATEGORIES: ReadonlySet<string> = new Set(
  "identity hero alterEgo ally event resource support upgrade".split(" "),
);
const QUERY_FIELDS: ReadonlySet<string> = new Set(
  "categories controller self facedown titled name trait anyTrait identitySetTitled printedForm".split(" "),
);

/** The one thing a card query asks for; none when it has a field or category not known here, or asks for two things. */
function queryAsks(
  query: TargetQuery | undefined,
  yours = query?.controller === "you",
  another = query?.self === false,
): Asks {
  if (!query || Object.keys(query).some((field) => !QUERY_FIELDS.has(field))) return [];
  const { categories, controller = "you", name, trait, titled, identitySetTitled: set, printedForm } = query;
  // Unless it is yours, an enemy could be what it names, or another player's card what has the trait.
  const known = (category: string) => PLAYER_CATEGORIES.has(category) || (yours && category === "character");
  if (query.self === true || controller !== "you" || !(categories?.every(known) ?? yours)) return [];
  const asks: AnyOf = [
    { want: "title", names: titled ? ("names" in titled ? titled.names : []) : name ? [name] : [] },
    { want: "trait", names: query.anyTrait ?? (trait ? [trait] : []) },
    { want: "set", names: set && "names" in set ? set.names : [] },
    { want: "formType", names: printedForm ? [printedForm] : [] },
  ];
  const [ask, ...others] = asks.filter(({ names }) => names.length > 0);
  if (!ask || others.length > 0 || (ask.want !== "title" && !yours) || (ask.want === "trait" && !categories)) return [];
  return [[{ ...ask, categories, yours, another }]];
}

/** One ask of all the parts, which is none at all when one of them asks for nothing. */
const either = (parts: readonly Asks[]): Asks => (parts.some((part) => part.length === 0) ? [] : [parts.flat(2)]);

/** What must be so for a condition to hold. */
function conditionAsks(condition: Predicate | undefined): Asks {
  switch (condition?.kind) {
    case "and":
      return condition.of.flatMap(conditionAsks);
    case "or":
      return either(condition.of.map(conditionAsks));
    case "exists":
      return queryAsks(condition.query);
    case "refMatches":
      return queryAsks(condition.query.hasAttachment);
    case "compare": {
      const { left, op, right } = condition;
      if (left.kind !== "count" || op !== "atLeast" || right.kind !== "const" || right.value < 1) return [];
      // "If you control at least 3 Web-Warrior cards": one of them is not enough, so the ally does not count.
      return queryAsks(right.value > 1 ? { ...left.query, self: false } : left.query);
    }
    case "hasTrait":
      return isYou(condition.of) ? [[{ want: "identityTrait", names: [condition.trait] }]] : [];
    case "faceNamed":
      return isYou(condition.of) ? [[{ want: "identity", names: [condition.name] }]] : [];
    case "inAdditionalForm": {
      const { player, formType, name } = condition;
      if (player.kind !== "controller") return [];
      return [[name ? { want: "form", formType, names: [name] } : { want: "formType", names: [formType] }]];
    }
    default:
      return [];
  }
}

/** What an ability's effects need to do anything: the card they search for, choose or name. */
function effectAsks(effects: readonly EffectSpec[]): Asks {
  /** A search of your own deck, hand or discard pile asks for another card of yours. */
  const search = (player: { readonly kind: string } | undefined, query: TargetQuery | undefined): Asks =>
    player?.kind === "controller" ? queryAsks(query, true, true) : [];
  return effects.flatMap((effect): Asks => {
    switch (effect.kind) {
      case "if": {
        const condition = conditionAsks(effect.condition);
        // With an "otherwise", failing the condition loses nothing unless that asks for something too.
        return effect.otherwise?.length ? either([condition, effectAsks(effect.otherwise)]) : condition;
      }
      case "chooseCards": {
        const { from } = effect;
        if (from.kind === "zone") return search(from.player, from.filter);
        // "Look at the top 5 cards of your deck": an earlier effect's cards.
        const slot = from.kind === "ref" && from.ref.kind === "slot" ? from.ref.slot : undefined;
        const looked = effects.flatMap((one) =>
          one.kind === "selectCards" && one.slot === slot ? [one.cards] : [],
        )[0];
        return looked?.kind === "zone" && from.kind === "ref" ? search(looked.player, from.filter) : [];
      }
      case "findCard":
        return search(effect.owner, effect.query);
      case "discardDeckUntil":
        return search(effect.player, effect.filter);
      case "chooseTarget":
        return queryAsks(effect.query);
      case "ready":
      case "placeThreat":
        return effect.target.kind === "each" ? queryAsks(effect.target.query) : [];
      case "addCounters": {
        const { target, amount } = effect;
        // "Resources generated by SP//dr Suit's ability": the ability is named by its card's id.
        const paidBy = amount.kind === "var" && /^paid\.ability\.([^.]+)\./.exec(amount.name)?.[1];
        if (paidBy) return [[{ want: "cardId", names: [paidBy] }]];
        return target.kind === "named" ? [[{ want: "title", names: [target.name] }]] : [];
      }
      default:
        return [];
    }
  });
}

/** What an ability asks for to work. A modifier that is a penalty is no loss. */
function workAsks({ trigger, cost, effects }: AbilityDefinition): Asks {
  const pick = cost?.exhaustCards;
  const asks = [...(pick && "query" in pick ? queryAsks(pick.query) : []), ...effectAsks(effects)];
  if (trigger.kind !== "constant") {
    const on = "on" in trigger ? trigger.on : undefined;
    const resolved = on?.on === "abilityResolved" && on.playerIs === "controller" ? on.sourceIs : undefined;
    return [...("while" in trigger ? conditionAsks(trigger.while) : []), ...queryAsks(resolved, true, false), ...asks];
  }
  const { modifiers = [], costModifiers = [], keywordGrants = [], rules = [] } = trigger;
  const conditions = [
    ...modifiers.map((one) => (Number(one.amount) > 0 ? one.while : undefined)),
    ...costModifiers.map((one) => (Number(one.delta) < 0 ? one.while : undefined)),
    ...keywordGrants.map((one) => (one.loses ? undefined : one.while)),
    ...rules.map((rule) => (rule.kind === "excludedFromAllyLimit" ? rule.while : undefined)),
    ...rules.map((rule) => (rule.kind === "reduceDamageTaken" ? rule.consequential?.if : undefined)),
  ];
  return [...conditions.flatMap(conditionAsks), ...asks];
}

const definitionsOf = (card: AnyCard, abilities: AbilityRegistry): readonly AbilityDefinition[] =>
  abilityRefsOf(card).flatMap((ref) => abilities[ref.id] ?? []);

/** What a card asks for before it can be played: the card data's restrictions, in the words of an ability's own. */
function playAsks(card: AnyCard, abilities: AbilityRegistry, traitLifted: boolean): Asks {
  const printed = "playRestrictions" in card ? card.playRestrictions : undefined;
  const yours = traitLifted ? undefined : printed?.requiresIdentityTrait;
  const trait = printed?.requiresControlledCharacterTrait;
  const keywords: readonly KeywordInstance[] = "keywords" in card ? card.keywords : [];
  return [
    ...[yours ? [yours] : [], ...keywords.map((one) => (one.name === "prerequisite" && one.traits) || [])]
      .filter((names) => names.length > 0)
      .map((names): AnyOf => [{ want: "identityTrait", names }]),
    ...(trait ? queryAsks({ categories: ["character"], trait, controller: "you" }) : []),
    ...definitionsOf(card, abilities).flatMap(({ trigger }) =>
      trigger.kind === "constant" ? conditionAsks(trigger.playOnlyIf) : [],
    ),
  ];
}

type Json = Readonly<Record<string, unknown>>;
/** Every trait an ability can give, always or for a while, as the data words it, wherever it sits. */
function grantsIn(node: unknown): readonly Json[] {
  if (Array.isArray(node)) return node.flatMap(grantsIn);
  if (typeof node !== "object" || node === null) return [];
  const record = node as Json;
  const lasting = record["kind"] === "grantTraitUntil" && !record["loses"] ? [record] : [];
  const always = (record["traitGrants"] as readonly Json[] | undefined) ?? [];
  return [...lasting, ...always, ...Object.values(record).flatMap(grantsIn)];
}

const setOwnerOf = (card: AnyCard): string | null => {
  const aspect = "aspect" in card ? String(card.aspect) : "";
  return aspect.startsWith("hero:") ? aspect.slice("hero:".length) : null;
};
const upper = (traits: readonly string[]): readonly string[] => traits.map((trait) => trait.toUpperCase());
const traitsOf = (card: AnyCard): readonly string[] => ("traits" in card ? upper(card.traits) : []);

/** The names of the forms of `formType` a card prints, on either face. */
function formNamesOf(card: AnyCard, formType: string): readonly string[] {
  const faces: { readonly name: string; readonly keywords?: readonly KeywordInstance[] }[] = [card as never];
  if ("flipSide" in card && card.flipSide) faces.push(card.flipSide);
  const isForm = (keyword: KeywordInstance): boolean => keyword.name === "form" && keyword.formType === formType;
  return faces.filter((face) => face.keywords?.some(isForm)).map((face) => face.name);
}

/** In place of copied traits (Rogue's touch): they could be any. */
const ANY_TRAIT = "*";

interface PoolIndex {
  readonly identities: readonly HeroIdentityCard[];
  /** Each hero's own set, by identity card id. */
  readonly sets: ReadonlyMap<string, readonly AnyCard[]>;
  /** The cards a player's deck can hold, by title. */
  readonly titles: ReadonlyMap<string, readonly AnyCard[]>;
  /** The set-aside cards a card brings (New Recruits' X-Men allies, by its title): they can't be on a deck list. */
  readonly linked: ReadonlyMap<string, readonly AnyCard[]>;
}

const INDEXES = new WeakMap<ReadonlyMap<string, AnyCard>, PoolIndex>();

function indexOf(cardsById: ReadonlyMap<string, AnyCard>): PoolIndex {
  const known = INDEXES.get(cardsById);
  if (known) return known;
  const identities: HeroIdentityCard[] = [];
  const sets = new Map<string, AnyCard[]>();
  const titles = new Map<string, AnyCard[]>();
  const linked = new Map<string, AnyCard[]>();
  for (const card of cardsById.values()) {
    if (card.type === "hero_identity") {
      identities.push(card);
      continue;
    }
    if (!isPlayerCardType(card)) continue;
    const owner = setOwnerOf(card);
    if (owner !== null) sets.set(owner, [...(sets.get(owner) ?? []), card]);
    titles.set(card.name, [...(titles.get(card.name) ?? []), card]);
    for (const keyword of ("keywords" in card && card.keywords) || []) {
      if (keyword.name !== "linked" || keyword.cardTitle === undefined) continue;
      linked.set(keyword.cardTitle, [...(linked.get(keyword.cardTitle) ?? []), card]);
    }
  }
  const index = { identities, sets, titles, linked };
  INDEXES.set(cardsById, index);
  return index;
}

export interface AllyNeedsEnv {
  readonly cardsById: ReadonlyMap<string, AnyCard>;
  readonly abilities: AbilityRegistry;
  /** The pack settings that lift a card's "play only if your identity has the X trait" (`PlayerSetup.deckLifts`). */
  readonly lifts?: DeckLiftSettings | undefined;
}

/**
 * What `ally`'s abilities ask for that `deck` does not hold and its hero is not. Empty (quiet) when the hero fits, when
 * the deck or the hero's own set (a permanent form card) holds a card that fits, and for an ally of that set.
 */
export function allyNeedsOf(ally: AnyCard, deck: NeedsDeck, env: AllyNeedsEnv): readonly AllyNeed[] {
  let read = READ.get(deck);
  if (read?.cardsById !== env.cardsById || read.abilities !== env.abilities || read.lifts !== env.lifts) {
    const { cardsById, abilities, lifts } = env;
    READ.set(deck, (read = { cardsById, abilities, lifts, needs: new Map() }));
  }
  let needs = read.needs.get(ally);
  if (!needs) read.needs.set(ally, (needs = readNeeds(ally, deck, env)));
  return needs;
}

type NeedsDeck = Pick<Deck, "identityCardId" | "identityPrinting" | "cards" | "cameoAlly">;

/** By deck, never changed in place: the builder asks the same of it several times on every redraw. */
const READ = new WeakMap<NeedsDeck, AllyNeedsEnv & { readonly needs: Map<AnyCard, readonly AllyNeed[]> }>();

function readNeeds(ally: AnyCard, deck: NeedsDeck, env: AllyNeedsEnv): readonly AllyNeed[] {
  if (ally.type !== "ally") return [];
  const identity = env.cardsById.get(deck.identityCardId as string);
  if (identity?.type !== "hero_identity") return [];
  // A progressing identity (Ironheart) is each of its versions in turn.
  const versions: readonly CardId[] = identity.progressingIdentity?.versions ?? [identity.id];
  const owner = setOwnerOf(ally);
  if (owner !== null && versions.includes(owner as CardId)) return [];
  // A game records the pack settings of the deck list's cards only, so Cameo's planned ally has none.
  const lifts = deck.cards.some((line) => line.cardId === ally.id && line.quantity > 0) ? env.lifts : undefined;
  // Switched off, the setting is the deck check's own warning (`validateDeck`), so it is not said twice.
  const lifted = [lifts?.on, lifts?.off].some((setting) => deckLiftHas(setting, ally.id, "identityTrait"));
  const toPlay = playAsks(ally, env.abilities, lifted);
  const toWork = definitionsOf(ally, env.abilities).flatMap(workAsks);
  if (toPlay.length + toWork.length === 0) return [];

  const index = indexOf(env.cardsById);
  const printing = deck.identityPrinting as string | undefined;
  const you = index.identities
    .filter((card) => versions.includes(card.id))
    .map((card) => (printing !== undefined ? withIdentityPrinting(card, printing) : undefined) ?? card);
  const yourFaces = you.flatMap((card) => [...heroFacesOf(card), card.alterEgo]);
  // Cameo shuffles its ally into the deck.
  const planned = plannedCameoAlly(deck, env.cardsById);
  // The ally itself is not one of them, but another copy of it is.
  const own = [
    ...deck.cards.flatMap(({ cardId, quantity }) =>
      quantity > (cardId === ally.id ? 1 : 0) ? (env.cardsById.get(cardId as string) ?? []) : [],
    ),
    ...versions.flatMap((id) => index.sets.get(id as string) ?? []),
    ...(planned && planned.id !== ally.id ? [planned] : []),
  ];
  const held = [...own, ...own.flatMap((card) => index.linked.get(card.name) ?? [])];
  /** The held cards that can be played: one that first needs a Web-Warrior card is no way to play another such. */
  const playable = new Set<AnyCard>();
  /** The traits a grant could give your identity (with its own), and your cards. */
  const yourTraits = new Set(yourFaces.flatMap((face) => upper(face.traits)));
  const cardTraits = new Set<string>();
  const some = (traits: readonly string[], of: readonly string[]): boolean =>
    of.includes(ANY_TRAIT) || traits.some((trait) => of.includes(trait));

  const isHero = (name: string): boolean => index.identities.some((card) => identityCardTitledAs(card, name));
  const youAre = (name: string): boolean => you.some((card) => identityCardTitledAs(card, name));
  const inSetOf = (card: AnyCard, title: string): boolean => {
    const hero = env.cardsById.get(setOwnerOf(card) ?? "");
    return hero?.type === "hero_identity" && identityCardTitledAs(hero, title);
  };
  const formsOf = (type: string): readonly string[] => held.flatMap((card) => formNamesOf(card, type));

  /** The need an ask would be, with whether this deck meets it; null for an ask any deck might meet. */
  const read = (ask: Ask, toPlay: boolean): (Omit<AllyNeed, "toPlay"> & { readonly met: boolean }) | null => {
    const { names } = ask;
    const traits = upper(names);
    switch (ask.want) {
      case "title": {
        // Another player can have the card, so the ally can be played after all.
        if (toPlay && !ask.yours) return null;
        const orHero = takesIdentity(ask.categories);
        const heroes = orHero ? names.filter(isHero) : [];
        const printed = (name: string) => index.titles.get(name)?.some((card) => fits(card, ask.categories));
        const wanted = heroes.length > 0 ? heroes : names.filter(printed);
        if (wanted.length === 0) return null;
        // The ally itself counts: Jubilee's "Wolverine or Jubilee" always finds one.
        const cards = orHero ? [ally, ...held] : [ally, ...held].filter((card) => fits(card, ask.categories));
        const met = names.some(
          (name) => (orHero && youAre(name)) || cards.some((card) => cardTitledAs(card, card.name, name)),
        );
        return { kind: heroes.length > 0 ? "character" : "card", names: wanted, as: "title", met };
      }
      case "cardId": {
        const card = env.cardsById.get(names[0]!);
        if (!card || (card.type !== "hero_identity" && setOwnerOf(card) === null)) return null;
        const met = [...you, ...held].some((one) => one.id === card.id);
        return { kind: "card", names: [card.name], as: "title", met };
      }
      case "identity":
        return names.some(isHero) ? { kind: "identity", names, as: "title", met: names.some(youAre) } : null;
      case "identityTrait":
        return { kind: "identityTrait", names: traits, as: "trait", met: some(traits, [...yourTraits]) };
      case "form":
        return { kind: "form", names, as: "title", met: formsOf(ask.formType!).includes(names[0]!) };
      case "formType":
        return { kind: "form", names, as: "formType", met: formsOf(names[0]!).length > 0 };
      case "set": {
        const met = names.some((title) => youAre(title) || held.some((card) => inSetOf(card, title)));
        return names.some(isHero) ? { kind: "ownCards", names, as: "title", met } : null;
      }
      case "trait": {
        const yourCards = toPlay ? [...playable] : ask.another ? held : [ally, ...held];
        const met =
          (takesIdentity(ask.categories) && some(traits, [...yourTraits])) ||
          yourCards.some((card) => fits(card, ask.categories) && some(traits, [...traitsOf(card), ...cardTraits]));
        return { kind: "ownCards", names: traits, as: "trait", met };
      }
    }
  };

  /** Worded together: what is asked of your identity and its forms, and the parts of one "or". */
  const lacking = (asks: readonly AnyOf[], toPlay: boolean): readonly AllyNeed[] => {
    const needs = new Map<string, AllyNeed>();
    asks.forEach((anyOf, at) => {
      const all = anyOf.map((ask) => read(ask, toPlay));
      if (all.some((need) => need === null || need.met)) return;
      for (const { kind, names, as } of all.flatMap((need) => need ?? [])) {
        const ofYou = kind === "identity" || kind === "identityTrait" || kind === "form";
        const key = [kind, as, ofYou ? "" : anyOf.length > 1 ? at : names.join("|")].join(":");
        needs.set(key, { kind, as, toPlay, names: [...new Set([...(needs.get(key)?.names ?? []), ...names])] });
      }
    });
    return [...needs.values()];
  };

  const give = (giver: AnyCard): void => {
    const isYours = you.some((card) => card === giver);
    for (const { trait, traitsOf: copied, target = {} } of definitionsOf(giver, env.abilities).flatMap(grantsIn)) {
      const { kind, self } = target as Json;
      const toGiver = kind === "self" || self === true;
      // Hope Summers copies your identity's.
      const from = (copied ?? {}) as TargetQuery;
      const copiesYou = from.categories?.join() === "identity" && from.controller === "you";
      for (const given of trait ? [String(trait).toUpperCase()] : copiesYou ? [...yourTraits] : [ANY_TRAIT]) {
        if (!toGiver || isYours) yourTraits.add(given);
        if (toGiver ? !isYours : !isYou(target as TargetRef)) cardTraits.add(given);
      }
    }
  };
  // What can be played, and the traits that gives: not Honorary X-Men for one who is no X-Man. One card may open the
  // next, so until none is new.
  const known = (): number => playable.size + yourTraits.size + cardTraits.size;
  for (let before = -1; before < known();) {
    before = known();
    you.forEach(give);
    for (const card of held) {
      const open = deckLiftHas(env.lifts?.on, card.id, "identityTrait");
      if (lacking(playAsks(card, env.abilities, open), true).length > 0) continue;
      playable.add(card);
      give(card);
    }
  }

  const unplayable = lacking(toPlay, true);
  if (unplayable.length > 0) return unplayable;
  give(ally);
  return lacking(toWork, false);
}
