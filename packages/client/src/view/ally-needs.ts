/**
 * What an ally's ability looks for that the deck it sits in does not give it (issues #1827, #1664): Honey Badger in a
 * Nebula deck readies X-23, who isn't there. Read from the ally's ability definitions (the data the game itself runs),
 * so a new card or a community pack's card is covered with no list to keep. Only a note: nothing here decides legality.
 * "Play only if ..." is read too, whether the card data or an ability holds it (Stinger, Moon Girl), and comes first: an
 * ally that can't be played needs no other note.
 * It never claims the ability is dead where another seat or an ally could supply what is named (`kind` says which).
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
  type TargetQuery,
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
  | { readonly want: "title"; readonly names: readonly string[]; readonly categories: Categories }
  | {
      readonly want: "trait";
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
const takesIdentity = (categories: readonly unknown[]): boolean =>
  categories.some((category) => IDENTITY_CATEGORIES.has(category));
/** Whether a card of a deck is one of `categories`. */
const fits = (card: AnyCard, categories: Categories): boolean =>
  !categories || categories.includes(card.type) || (card.type === "ally" && categories.includes("character"));
/** The plain hosts ("Attach to ...") a hero can be. */
const IDENTITY_HOSTS: ReadonlySet<string> = new Set(["hero", "yourIdentity", "friendlyCharacter", "anyCharacter"]);

/** An "otherwise" that does something: the condition picks between two effects, so failing it loses nothing. */
const doesSomething = (otherwise: unknown): boolean =>
  otherwise !== undefined && json(otherwise)["value"] !== 0 && (otherwise as { length?: number }).length !== 0;

/**
 * Everything a definition asks for. What it negates ("not a Vehicle", "if you are not Giant") asks for nothing, and an
 * "or" is one ask, which is none at all when one of its parts asks for nothing. Nor does an amount ("for each
 * Web-Warrior card"), which only grows. `playOnlyIf` is `playAsks`'s to read.
 */
function asksIn(node: unknown): readonly AnyOf[] {
  if (Array.isArray(node)) return node.flatMap(asksIn);
  if (typeof node !== "object" || node === null) return [];
  const record = node as Json;
  const kind = record["kind"];
  if (kind === "not" || kind === "count") return [];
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
  if (record["titled"] !== undefined) asks.push({ want: "title", names: names("titled"), categories });
  for (const title of names("identitySetTitled")) asks.push({ want: "set", names: [title] });
  if (printedForm) asks.push({ want: "form", formType: printedForm, names: [] });
  if (kind === "inAdditionalForm")
    asks.push({ want: "form", formType: text("formType") ?? "", names: name ? [name] : [] });
  else if (kind === "faceNamed" && name && isYou(record["of"])) asks.push({ want: "identity", names: [name] });
  else if (kind === "hasTrait" && trait && isYou(record["of"])) asks.push({ want: "identityTrait", names: [trait] });
  else if (name && (kind === "named" || kind === undefined)) asks.push({ want: "title", names: [name], categories });
  if (traits && categories) {
    const another = record["self"] === false || json(record["not"])["self"] === true;
    asks.push({ want: "trait", names: traits, categories, yours: record["controller"] === "you", another });
  }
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
  return asksIn([
    yours && { kind: "hasTrait", of: YOU, trait: yours },
    character && { kind: "exists", query: { categories: ["character"], trait: character, controller: "you" } },
    ...constantsOf(card, abilities).map((constant) => constant.playOnlyIf),
  ]);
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

interface PoolIndex {
  readonly identities: readonly HeroIdentityCard[];
  /** Each hero's own set, by identity card id. */
  readonly sets: ReadonlyMap<string, readonly AnyCard[]>;
  /** The cards a player's deck can hold, by title. */
  readonly titles: ReadonlyMap<string, readonly AnyCard[]>;
  /** Traits whose every card of a player's belongs to some hero's set: nothing else can stand in for them. */
  readonly heroOnlyTraits: ReadonlySet<string>;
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
  const index = { identities, sets, titles, heroOnlyTraits };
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
  const lifted = (card: AnyCard): boolean => deckLiftHas(env.lifts?.on, card.id, "identityTrait");
  // Switched off, the setting is the deck check's own warning (`validateDeck`), so it is not said twice.
  const saidElsewhere = deckLiftHas(env.lifts?.off, ally.id, "identityTrait");
  const toPlay = playAsks(ally, env.abilities, lifted(ally) || saidElsewhere);
  const toWork = abilityRefsOf(ally).flatMap((ref) => asksIn(env.abilities[ref.id]));
  if (toPlay.length + toWork.length === 0) return [];

  const index = indexOf(env.cardsById);
  const printing = deck.identityPrinting as string | undefined;
  const you = index.identities
    .filter((card) => versions.includes(card.id))
    .map((card) => (printing !== undefined ? withIdentityPrinting(card, printing) : undefined) ?? card);
  const yourFaces = you.flatMap((card) => [...heroFacesOf(card), card.alterEgo]);
  const yourTraits = new Set(yourFaces.flatMap((face) => upper(face.traits)));
  const held = [
    ...deck.cards.flatMap((line) => (line.quantity > 0 ? (env.cardsById.get(line.cardId as string) ?? []) : [])),
    ...versions.flatMap((id) => index.sets.get(id as string) ?? []),
  ].filter((card) => card.id !== ally.id);
  /** The held cards that can be played: one that first needs a Web-Warrior card is no way to play another such. */
  const playable = new Set<AnyCard>();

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
        const heroes = names.filter(isHero);
        const printed = (name: string) => index.titles.get(name)?.some((card) => fits(card, ask.categories));
        const wanted = heroes.length > 0 ? heroes : names.filter(printed);
        if (wanted.length === 0) return null;
        // The ally itself counts: Jubilee's "Wolverine or Jubilee" always finds one.
        const met = names.some(
          (name) => youAre(name) || [ally, ...held].some((card) => cardTitledAs(card, card.name, name)),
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
        return { kind: "identityTrait", names: traits, as: "trait", met: traits.some((one) => yourTraits.has(one)) };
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
        const { categories = [], yours, another } = ask;
        // Anyone's card will do, and another player may have one.
        if (!yours && !traits.every((trait) => index.heroOnlyTraits.has(trait))) return null;
        const yourCards = toPlay ? [...playable] : another ? held : [ally, ...held];
        const met =
          yourCards.some((card) => fits(card, categories) && traitsOf(card).some((trait) => traits.includes(trait))) ||
          (takesIdentity(categories) && traits.some((trait) => yourTraits.has(trait)));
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

  // A card of yours can give your identity a trait, if you can play it and it can go on you: Warrior of the Great Web
  // on Spider-Woman, never Honorary X-Men on one who is no X-Man. One gift may open the next, so until none is new.
  const reachesYou = (target: TargetQuery, host: AttachmentHost | undefined): boolean => {
    const has = (trait: string): boolean => yourTraits.has(trait.toUpperCase());
    if (target.self || (target.categories && !takesIdentity(target.categories))) return false;
    if ((target.trait && !has(target.trait)) || (target.anyTrait && !target.anyTrait.some(has))) return false;
    if (!host || IDENTITY_HOSTS.has(host.kind)) return true;
    if (host.kind !== "qualified" || !takesIdentity([host.category]) || (host.trait && !has(host.trait))) return false;
    const { titleContains } = host;
    return titleContains === undefined || yourFaces.some((face) => face.faceName.includes(titleContains));
  };
  for (let known = -1; known < playable.size + yourTraits.size;) {
    known = playable.size + yourTraits.size;
    for (const card of held) {
      if (lacking(playAsks(card, env.abilities, lifted(card)), true).length > 0) continue;
      playable.add(card);
      for (const { trait, target } of constantsOf(card, env.abilities).flatMap(
        (constant) => constant.traitGrants ?? [],
      ))
        if (trait && reachesYou(target, "attachesTo" in card ? card.attachesTo : undefined))
          yourTraits.add(trait.toUpperCase());
    }
  }

  const unplayable = lacking(toPlay, true);
  return unplayable.length > 0 ? unplayable : lacking(toWork, false);
}
