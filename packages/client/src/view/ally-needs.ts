/**
 * What an ally's ability looks for that the deck it sits in does not give it (issues #1827, #1664): Honey Badger in a
 * Nebula deck readies X-23, who isn't there. Read from the ally's ability definitions (the data the game itself runs),
 * so a new card or a community pack's card is covered with no list to keep. Only a note: nothing here decides legality.
 * "Play only if ..." is read too, whether the card data or an ability holds it (Stinger, Moon Girl), and comes first: an
 * ally that can't be played needs no other note.
 * A wrong note is worse than a missing one: where another player, an enemy or a gained trait could supply what is asked,
 * it says nothing, or only what the deck itself lacks (`kind` says which).
 */
import {
  withIdentityPrinting,
  type AnyCard,
  type AttachmentHost,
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
  type AbilityRegistry,
  type DeckLiftSettings,
} from "@mc/engine";

/**
 * - `character`: a hero by title ("ready X-23"); a hero or ally of that title at the table will do.
 * - `card`: a card by title ("Phoenix Force", "Surveillance Team").
 * - `identity`: the text asks what "you" are (Psylocke: Angel or Archangel).
 * - `identityTrait`: the text asks for a trait of your identity (Ant-Man: Giant or Tiny).
 * - `form`: the text asks for an additional form of yours, by name (Vivian: Intangible, Dense) or by type (Blue Marvel: energy).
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
type Ask =
  | { readonly want: "set" | "identity" | "identityTrait" | "cardId"; readonly names: readonly string[] }
  | {
      readonly want: "title" | "trait";
      readonly names: readonly string[];
      readonly categories: Categories;
      /** Only cards of your own will do, not another player's. */
      readonly yours: boolean;
      /** The ally itself does not count. */
      readonly another: boolean;
    }
  /** No names: any form of that type. */
  | { readonly want: "form"; readonly formType: string; readonly names: readonly string[] };
/** Asks any one of which will do. */
type AnyOf = readonly Ask[];
type Categories = readonly unknown[] | undefined;

type Json = Readonly<Record<string, unknown>>;
const json = (value: unknown): Json => (typeof value === "object" && value !== null ? (value as Json) : {});

/** "You": the identity of the ability's own controller, not the attacked player's or the villain. */
const YOU = { kind: "identityOf", player: { kind: "controller" } } as const;
const isController = (ref: unknown): boolean => json(ref)["kind"] === "controller";
const isYou = (ref: unknown): boolean => json(ref)["kind"] === YOU.kind && isController(json(ref)["player"]);

const IDENTITY_CATEGORIES: ReadonlySet<unknown> = new Set(["identity", "hero", "alterEgo", "character"]);
const takesIdentity = (categories: Categories): boolean =>
  !categories || categories.some((category) => IDENTITY_CATEGORIES.has(category));
/** The cards a deck holds, and your identity: an ask for none of these is about the encounter side. */
const DECK_CATEGORIES: ReadonlySet<unknown> = new Set(["ally", "event", "resource", "support", "upgrade"]);
const takesYours = (categories: Categories): boolean =>
  takesIdentity(categories) || categories!.some((category) => DECK_CATEGORIES.has(category));
/** Whether a card of a deck is one of `categories`. */
const fits = (card: AnyCard, categories: Categories): boolean =>
  !categories || categories.includes(card.type) || (card.type === "ally" && categories.includes("character"));

/** Amounts: "for each Web-Warrior card" only grows, so it asks for nothing. */
const AMOUNTS: ReadonlySet<unknown> = new Set(["count", "handCount", "countInRef", "victoryDisplayCount"]);

/** An "otherwise" that does something: the condition picks between two effects, so failing it loses nothing. */
const doesSomething = (otherwise: unknown): boolean =>
  otherwise !== undefined && json(otherwise)["value"] !== 0 && (otherwise as { length?: number }).length !== 0;

/**
 * Everything a definition asks for. What it negates ("not a Vehicle", "if you are not Giant") asks for nothing, and an
 * "or" is one ask, which is none at all when one of its parts asks for nothing. `playOnlyIf` is `playAsks`'s to read.
 */
function asksIn(node: unknown): readonly AnyOf[] {
  if (Array.isArray(node)) return node.flatMap(asksIn);
  if (typeof node !== "object" || node === null) return [];
  const record = node as Json;
  const kind = record["kind"];
  if (kind === "not" || AMOUNTS.has(kind)) return [];
  if (kind === "or") {
    const parts = (record["of"] as readonly unknown[]).map(asksIn);
    return parts.some((part) => part.length === 0) ? [] : [parts.flat(2)];
  }
  const asks: Ask[] = [];
  const text = (key: string): string | null => (typeof record[key] === "string" ? (record[key] as string) : null);
  const names = (key: string): readonly string[] => (json(record[key])["names"] as readonly string[] | undefined) ?? [];
  const categories = record["categories"] as Categories;
  const name = text("name");
  const trait = text("trait");
  const traits = trait ? [trait] : (record["anyTrait"] as readonly string[] | undefined);
  const printedForm = text("printedForm");
  const another = record["self"] === false || json(record["not"])["self"] === true;
  const from = { categories, yours: record["controller"] === "you", another };
  if (record["titled"] !== undefined) asks.push({ want: "title", names: names("titled"), ...from });
  for (const title of names("identitySetTitled")) asks.push({ want: "set", names: [title] });
  if (printedForm) asks.push({ want: "form", formType: printedForm, names: [] });
  if (kind === "inAdditionalForm")
    asks.push({ want: "form", formType: text("formType") ?? "", names: name ? [name] : [] });
  else if (kind === "faceNamed" && name && isYou(record["of"])) asks.push({ want: "identity", names: [name] });
  else if (kind === "hasTrait" && trait && isYou(record["of"])) asks.push({ want: "identityTrait", names: [trait] });
  else if (name && (kind === "named" || kind === undefined)) asks.push({ want: "title", names: [name], ...from });
  if (traits && categories) asks.push({ want: "trait", names: traits, ...from });
  // "Resources generated by SP//dr Suit's ability": the ability is named by its card's id (`paid.ability.<id>.…`).
  const paidBy = name && /^paid\.ability\.([^.]+)\./.exec(name)?.[1];
  if (paidBy) asks.push({ want: "cardId", names: [paidBy] });
  const condition = record["condition"] !== undefined ? "condition" : "if";
  const choosesOnly = doesSomething(record["otherwise"] ?? record["else"]);
  const skipped = new Set(["not", "playOnlyIf", ...(choosesOnly ? [condition] : [])]);
  // A search of your own deck, hand or discard pile, or a trigger on your own card, asks for another card of yours.
  const ofYours = isController(record["player"] ?? record["owner"]) || record["playerIs"] === "controller";
  const inside = Object.entries(record).flatMap(([key, value]) => {
    if (skipped.has(key)) return [];
    const yours = ofYours && ["filter", "query", "sourceIs"].includes(key);
    return asksIn(yours ? { ...json(value), controller: "you", self: false } : value);
  });
  // "If you control at least 3 Web-Warrior cards": one of them is not enough, so the ally does not count.
  const counted = kind === "compare" && record["op"] === "atLeast" ? json(record["left"])["query"] : undefined;
  return [...asks.map((ask) => [ask]), ...inside, ...asksIn(counted && { ...json(counted), self: false })];
}

/** The rules a card's abilities always apply, each a `constant` trigger. */
const constantsOf = (card: AnyCard, abilities: AbilityRegistry) =>
  abilityRefsOf(card).flatMap((ref) => {
    const trigger = abilities[ref.id]?.trigger;
    return trigger?.kind === "constant" ? [trigger] : [];
  });

/** What a card asks for before it can be played: the card data's restrictions, in the words of an ability's own. */
function playAsks(card: AnyCard, abilities: AbilityRegistry, traitLifted: boolean): readonly AnyOf[] {
  const printed = "playRestrictions" in card ? card.playRestrictions : undefined;
  const yours = traitLifted ? undefined : printed?.requiresIdentityTrait;
  const character = printed?.requiresControlledCharacterTrait;
  const keywords: readonly KeywordInstance[] = "keywords" in card ? card.keywords : [];
  const prerequisites = keywords.flatMap((one) => (one.name === "prerequisite" && one.traits ? [one.traits] : []));
  const youHave = (trait: string) => ({ kind: "hasTrait", of: YOU, trait });
  return asksIn([
    yours && youHave(yours),
    ...prerequisites.map((traits) => ({ kind: "or", of: traits.map(youHave) })),
    character && { kind: "exists", query: { categories: ["character"], trait: character, controller: "you" } },
    ...constantsOf(card, abilities).map((constant) => constant.playOnlyIf),
  ]);
}

/** Every trait a card's abilities can give, always or for a while, as the data words it. */
function grantsIn(node: unknown): readonly Json[] {
  if (Array.isArray(node)) return node.flatMap(grantsIn);
  if (typeof node !== "object" || node === null) return [];
  const record = node as Json;
  const here = record["kind"] === "grantTraitUntil" ? [record] : ((record["traitGrants"] as readonly Json[]) ?? []);
  return [...here, ...Object.values(record).flatMap(grantsIn)];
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

/** Every trait a character prints, on any of its faces. */
function characterTraitsOf(card: AnyCard): readonly string[] {
  if (card.type === "hero_identity") return [...heroFacesOf(card), card.alterEgo].flatMap((face) => upper(face.traits));
  if (card.type === "villain") return card.sides.flatMap((side) => side.stages.flatMap((stage) => upper(stage.traits)));
  return card.type === "ally" || card.type === "minion" ? traitsOf(card) : [];
}

interface PoolIndex {
  readonly identities: readonly HeroIdentityCard[];
  /** Each hero's own set, by identity card id. */
  readonly sets: ReadonlyMap<string, readonly AnyCard[]>;
  /** The cards a player's deck can hold, by title. */
  readonly titles: ReadonlyMap<string, readonly AnyCard[]>;
  /** Traits whose every card of a player's belongs to some hero's set: nothing else can stand in for them. */
  readonly heroOnlyTraits: ReadonlySet<string>;
  /** The traits some character has: what a copy of one's traits (Rogue's touch) could give. */
  readonly characterTraits: readonly string[];
}

const INDEXES = new WeakMap<ReadonlyMap<string, AnyCard>, PoolIndex>();

function indexOf(cardsById: ReadonlyMap<string, AnyCard>): PoolIndex {
  const known = INDEXES.get(cardsById);
  if (known) return known;
  const identities: HeroIdentityCard[] = [];
  const sets = new Map<string, AnyCard[]>();
  const titles = new Map<string, AnyCard[]>();
  const traits = new Map<string, boolean>();
  for (const card of cardsById.values()) {
    if (card.type === "hero_identity") {
      identities.push(card);
      continue;
    }
    if (!isPlayerCardType(card)) continue;
    const owner = setOwnerOf(card);
    if (owner !== null) sets.set(owner, [...(sets.get(owner) ?? []), card]);
    titles.set(card.name, [...(titles.get(card.name) ?? []), card]);
    for (const trait of traitsOf(card)) traits.set(trait, owner !== null && (traits.get(trait) ?? true));
  }
  const heroOnlyTraits = new Set([...traits].filter(([, heroOnly]) => heroOnly).map(([trait]) => trait));
  const characterTraits = [...new Set([...cardsById.values()].flatMap(characterTraitsOf))];
  const index = { identities, sets, titles, heroOnlyTraits, characterTraits };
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
export function allyNeedsOf(
  ally: AnyCard,
  deck: Pick<Deck, "identityCardId" | "identityPrinting" | "cards">,
  env: AllyNeedsEnv,
): readonly AllyNeed[] {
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
  const toWork = abilityRefsOf(ally).flatMap((ref) => asksIn(env.abilities[ref.id]));
  if (toPlay.length + toWork.length === 0) return [];

  const index = indexOf(env.cardsById);
  const printing = deck.identityPrinting as string | undefined;
  const you = index.identities
    .filter((card) => versions.includes(card.id))
    .map((card) => (printing !== undefined ? withIdentityPrinting(card, printing) : undefined) ?? card);
  const yourFaces = you.flatMap((card) => [...heroFacesOf(card), card.alterEgo]);
  const held = [
    ...deck.cards.flatMap((line) => (line.quantity > 0 ? (env.cardsById.get(line.cardId as string) ?? []) : [])),
    ...versions.flatMap((id) => index.sets.get(id as string) ?? []),
  ].filter((card) => card.id !== ally.id);
  /** The held cards that can be played: one that first needs a Web-Warrior card is no way to play another such. */
  const playable = new Set<AnyCard>();
  /** The traits each card here can have, your identity's under its card: printed, then what `give` adds. */
  const traitsNow = new Map<AnyCard, Set<string>>([ally, ...held].map((card) => [card, new Set(traitsOf(card))]));
  traitsNow.set(identity, new Set(yourFaces.flatMap((face) => upper(face.traits))));
  const has = (card: AnyCard, trait: string): boolean => traitsNow.get(card)!.has(trait.toUpperCase());

  const isHero = (name: string): boolean => index.identities.some((card) => identityCardTitledAs(card, name));
  const youAre = (name: string): boolean => you.some((card) => identityCardTitledAs(card, name));
  const inSetOf = (card: AnyCard, title: string): boolean => {
    const hero = env.cardsById.get(setOwnerOf(card) ?? "");
    return hero?.type === "hero_identity" && identityCardTitledAs(hero, title);
  };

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
      case "identityTrait": {
        return { kind: "identityTrait", names: traits, as: "trait", met: traits.some((one) => has(identity, one)) };
      }
      case "form": {
        const forms = held.flatMap((card) => formNamesOf(card, ask.formType));
        const met = names.length > 0 ? names.some((name) => forms.includes(name)) : forms.length > 0;
        return names.length > 0
          ? { kind: "form", names, as: "title", met }
          : { kind: "form", names: [ask.formType], as: "formType", met };
      }
      case "set": {
        const title = names[0]!;
        return isHero(title)
          ? { kind: "ownCards", names, as: "title", met: youAre(title) || held.some((card) => inSetOf(card, title)) }
          : null;
      }
      case "trait": {
        const { categories, yours, another } = ask;
        // Anyone's card will do, and another player may have one.
        if (!yours && (toPlay || !traits.every((trait) => index.heroOnlyTraits.has(trait)))) return null;
        if (!takesYours(categories)) return null;
        const yourCards = (toPlay ? [...playable] : another ? held : [ally, ...held]).filter((card) =>
          fits(card, categories),
        );
        const met = [...yourCards, ...(takesIdentity(categories) ? [identity] : [])].some((card) =>
          traits.some((trait) => has(card, trait)),
        );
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

  /** Whether `giver`'s grant can land on `card`: what it takes, and for an upgrade on someone, who it can go on. */
  const lands = (target: Json, giver: AnyCard, card: AnyCard): boolean => {
    if (target["kind"] === "self" || target["self"] === true) return card === giver;
    if (target["kind"] !== undefined) return !isYou(target) || card === identity;
    const categories = target["categories"] as Categories;
    if (card === identity ? !takesIdentity(categories) : !fits(card, categories)) return false;
    const wanted = target["trait"] ? [target["trait"]] : (target["anyTrait"] as readonly unknown[] | undefined);
    if (wanted && !wanted.some((trait) => has(card, String(trait)))) return false;
    const host = target["hostOfSelf"] && "attachesTo" in giver ? giver.attachesTo : undefined;
    return !host || canHost(host, card);
  };
  const canHost = (host: AttachmentHost, card: AnyCard): boolean => {
    const you = card === identity;
    if (host.kind === "hero" || host.kind === "yourIdentity") return you;
    if (host.kind === "friendlyCharacter" || host.kind === "anyCharacter") return you || card.type === "ally";
    if (host.kind === "ally") return card.type === "ally";
    if (host.kind === "anyOf") return host.hosts.some((one) => canHost(one, card));
    if (host.kind === "ifAble") return canHost(host.preferred, card) || canHost(host.otherwise, card);
    if (host.kind !== "qualified") return false;
    const { category, trait, titleContains } = host;
    if (category !== "character" && category !== "friendlyCharacter" && (you || category !== card.type)) return false;
    const names = you ? yourFaces.map((face) => face.faceName) : [card.name];
    return (
      (you || card.type === "ally") &&
      (!trait || has(card, trait)) &&
      (titleContains === undefined || names.some((name) => name.includes(titleContains)))
    );
  };
  const give = (giver: AnyCard): void => {
    for (const { trait, traitsOf: copied, target } of abilityRefsOf(giver).flatMap((ref) =>
      grantsIn(env.abilities[ref.id]),
    )) {
      const yours = [...traitsNow.get(identity)!];
      const given = trait
        ? [String(trait).toUpperCase()]
        : json(copied)["controller"] === "you"
          ? yours
          : index.characterTraits;
      for (const [card, traits] of traitsNow)
        if (lands(json(target), giver, card)) given.forEach((one) => traits.add(one));
    }
  };
  // What can be played, and the traits that gives: Warrior of the Great Web on Spider-Girl, never Honorary X-Men for one
  // who is no X-Man. One card may open the next, so until none is new.
  const known = (): number => [...traitsNow.values()].reduce((sum, traits) => sum + traits.size, playable.size);
  for (let before = -1; before < known();) {
    before = known();
    give(identity);
    for (const card of held) {
      const open = deckLiftHas(env.lifts?.on, card.id, "identityTrait");
      if (lacking(playAsks(card, env.abilities, open), true).length > 0) continue;
      playable.add(card);
      give(card);
    }
  }

  const unplayable = lacking(toPlay, true);
  return unplayable.length > 0 ? unplayable : lacking(toWork, false);
}
