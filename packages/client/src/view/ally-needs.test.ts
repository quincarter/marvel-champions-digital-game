import { describe, expect, it } from "vitest";
import { cardId, deckId, type AnyCard, type Deck } from "@mc/content";
import type { AbilityRegistry } from "@mc/engine";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { allyNeedLines, allyNeedMark, deckAllyNeedLines } from "./ally-need-words.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { loadCardText } from "./card-text.js";
import { allyNeedsOf } from "./ally-needs.js";

const cardsById = new Map<string, AnyCard>(POOL_CARDS.map((card) => [card.id as string, card]));
const env = { cardsById, abilities: POOL_DEPS.abilities, lang: "en" as const };
const NEBULA = "22001a";
const SPIDER_MAN = "01001a";

const deck = (identity: string, cards: readonly string[] = [], extra: Partial<Deck> = {}): Deck => ({
  id: deckId("d"),
  name: "Deck",
  identityCardId: cardId(identity),
  aspects: ["justice"],
  cards: cards.map((id) => ({ cardId: cardId(id), quantity: 1 })),
  source: { kind: "userBuilt", createdAt: "2027-01-01T00:00:00Z" },
  poolVersion: "x",
  ...extra,
});
const ally = (id: string): AnyCard => cardsById.get(id)!;
const needs = (id: string, on: Deck) => allyNeedsOf(ally(id), on, env);
const heroNamed = (name: string): string =>
  POOL_CARDS.find((card) => card.type === "hero_identity" && card.name === name)!.id as string;

const YOU = { kind: "identityOf", player: { kind: "controller" } };
/** A pack's ally whose one ability is `effects`, in the official pool with any `more` cards. */
const packAlly = (effects: unknown, more: readonly AnyCard[] = []) => {
  const abilities = [{ id: "x.t.01.ability" }];
  const card = { ...ally("01002"), id: "x.t.01", name: "Tester", aspect: "basic", abilities } as unknown as AnyCard;
  const definition = { trigger: { kind: "response", on: { on: "cardEntersPlay" } }, effects: [effects].flat() };
  return {
    card,
    env: {
      ...env,
      cardsById: new Map([...cardsById, ...[card, ...more].map((one) => [one.id as string, one] as const)]),
      abilities: { ...env.abilities, "x.t.01.ability": definition } as unknown as AbilityRegistry,
    },
  };
};
const readying = (query: unknown): unknown => ({ kind: "ready", target: { kind: "each", query } });
const ifThen = (condition: unknown, otherwise?: unknown): unknown => ({
  kind: "if",
  condition,
  then: [{ kind: "draw" }],
  ...(otherwise ? { otherwise: [otherwise] } : {}),
});

describe("allyNeedsOf on the real card pool", () => {
  it.each([
    ["43003", "character", ["X-23"]],
    ["06002", "character", ["Thor", "Odinson"]],
    ["60007", "character", ["Daredevil"]],
    ["42002", "identity", ["Angel", "Archangel"]],
    ["13002", "identityTrait", ["GIANT", "TINY"]],
    ["12002", "identityTrait", ["GIANT", "TINY"]],
    ["25003", "ownCards", ["Valkyrie"]],
    ["30002", "ownCards", ["Spider-Ham"]],
    ["33002", "ownCards", ["Cyclops"]],
    ["51002", "ownCards", ["BLACK PANTHER"]],
    ["34003", "card", ["Phoenix Force"]],
    ["21005", "form", ["energy"]],
    ["26003", "form", ["Intangible", "Dense"]],
    ["50036", "form", ["suit"]],
    // "Play only if your identity has the Avenger trait" is card data, not an ability (Stinger, Pete Wisdom).
    ["12014", "identityTrait", ["AVENGER"]],
    ["41018", "identityTrait", ["X-FORCE"]],
  ])("%s in another hero's deck needs %s %j", (id, kind, names) => {
    expect(needs(id, deck(NEBULA, [id]))).toMatchObject([{ kind, names }]);
  });

  it("is quiet for an ally of the deck's own hero", () => {
    const allies = ["43003", "06002", "60007", "42002", "13002", "25003", "30002", "33002", "51002", "34003"];
    for (const id of [...allies, "21005", "26003", "50036"]) {
      const owner = String((ally(id) as { aspect: string }).aspect).slice("hero:".length);
      expect(needs(id, deck(owner, [id])), id).toEqual([]);
    }
  });

  it("is quiet for allies that work for anyone", () => {
    // Black Cat, Nova Prime, Wong, Angel ("ready your identity"), and two aspect allies named after heroes.
    for (const id of ["01002", "17002", "09002", "41003", "49014", "49015"])
      expect(needs(id, deck(NEBULA, [id])), id).toEqual([]);
  });

  it("is quiet when the ally is itself one of the names its text takes: Jubilee's Wolverine or Jubilee", () => {
    expect(needs("35003", deck(NEBULA, ["35003"]))).toEqual([]);
  });

  it("asks for a trait only of a hero who has it on no face: Ant-Man and Wasp are both Giant and Tiny", () => {
    for (const hero of ["Ant-Man", "Wasp"])
      for (const id of ["13002", "12002"]) expect(needs(id, deck(heroNamed(hero), [id])), hero).toEqual([]);
  });

  it("takes either trait of an 'or': Mutant or X-Men for Colossus", () => {
    expect(needs("32048", deck(SPIDER_MAN, ["32048"]))).toMatchObject([
      { kind: "identityTrait", names: ["MUTANT", "X-MEN"] },
    ]);
    // Cable is X-Force and Mutant, Cyclops X-Men.
    for (const hero of ["Cable", "Cyclops"]) expect(needs("32048", deck(heroNamed(hero))), hero).toEqual([]);
  });

  it.each([
    // Each needs the trait it gives.
    ["33035", "Honorary X-Men"],
    ["42032", "X-Force Recruit"],
  ])("does not count %s, %s, which Spider-Man cannot use", (giver) => {
    expect(needs("42011", deck(SPIDER_MAN, ["42011", giver]))).toMatchObject([{ names: ["X-FORCE", "X-MEN"] }]);
  });

  it("counts a card giving the hero the trait: Warrior of the Great Web, Captain Marvel's own Cosmic Flight", () => {
    expect(needs("27017", deck(heroNamed("Spider-Woman"), ["27017", "30029"]))).toEqual([]);
    const aerial = packAlly(ifThen({ kind: "hasTrait", of: YOU, trait: "AERIAL" }));
    expect(allyNeedsOf(aerial.card, deck(NEBULA), aerial.env)).toHaveLength(1);
    expect(allyNeedsOf(aerial.card, deck(heroNamed("Captain Marvel")), aerial.env)).toEqual([]);
  });

  it("counts a trait another card, or the hero, can give an ally of the deck", () => {
    // Spider-Girl (04040) is a Web-Warrior card once Warrior of the Great Web is on her.
    for (const id of ["27048", "27010"]) {
      expect(needs(id, deck(NEBULA, [id, "04040", "30029"])), id).toEqual([]);
      expect(needs(id, deck(NEBULA, [id, "04040"])), id).toHaveLength(1);
    }
    // Rogue takes the traits of whoever she touches.
    expect(needs("12014", deck(heroNamed("Rogue"), ["12014"]))).toEqual([]);
    // The Rogue ally (48012) does too.
    expect(needs("27048", deck(NEBULA, ["27048", "48012"]))).toEqual([]);
    // Hope Summers (40204) copies your identity's traits only.
    expect(needs("27048", deck(NEBULA, ["27048", "40204"]))).toHaveLength(1);
    expect(needs("56052", deck(NEBULA, ["56052", "40204"]))).toHaveLength(1);
    expect(needs("56052", deck(heroNamed("Captain America"), ["56052", "40204"]))).toEqual([]);
    // Star-Lord's allies are all Guardians, no one else's are.
    const guardian = packAlly(
      ifThen({ kind: "exists", query: { categories: ["ally"], trait: "GUARDIAN", controller: "you", self: false } }),
    );
    expect(allyNeedsOf(guardian.card, deck(heroNamed("Star-Lord"), ["01002"]), guardian.env)).toEqual([]);
    expect(allyNeedsOf(guardian.card, deck(SPIDER_MAN, ["01002"]), guardian.env)).toHaveLength(1);
  });

  it("asks for a Web-Warrior card to play one that needs another: not itself, and not for a Web-Warrior hero", () => {
    expect(needs("27017", deck(NEBULA, ["27017"]))).toMatchObject([{ kind: "ownCards", names: ["WEB-WARRIOR"] }]);
    expect(needs("27017", deck(NEBULA, ["27017", "27010"]))).toEqual([]);
    expect(needs("27017", deck(heroNamed("Ghost-Spider"), ["27017"]))).toEqual([]);
  });

  it("does not let allies that all need a Web-Warrior card first stand in for one another", () => {
    const stuck = ["27017", "27048", "31021"];
    for (const id of stuck) {
      expect(needs(id, deck(NEBULA, stuck)), id).toMatchObject([{ kind: "ownCards", toPlay: true }]);
      expect(needs(id, deck(NEBULA, [...stuck, "27010"])), id).toEqual([]);
    }
  });

  it.each([
    // Her one ability uses a Technique upgrade; the encounter cards with that trait are no help.
    ["22002", "ownCards", ["TECHNIQUE"]],
    // One ability each, and it does nothing without the card.
    ["27040", "card", ["Surveillance Team"]],
    ["40015", "card", ["E.V.A."]],
    ["60020", "card", ["Dagger"]],
    ["27010", "ownCards", ["WEB-WARRIOR"]],
    ["27011", "ownCards", ["WEB-WARRIOR"]],
    ["30012", "ownCards", ["WEB-WARRIOR"]],
    ["31015", "ownCards", ["WEB-WARRIOR"]],
    ["36022", "ownCards", ["X-MEN", "X-FORCE"]],
    ["54032", "ownCards", ["PREPARATION"]],
  ])("%s does nothing of its own without %s %j", (id, kind, names) => {
    expect(needs(id, deck(SPIDER_MAN, [id]))).toMatchObject([{ kind, names, toPlay: false }]);
  });

  it("is quiet when the deck holds the card, for more of the same, and for what another player could supply", () => {
    const team = POOL_CARDS.find((card) => card.type === "support" && card.name === "Surveillance Team")!.id as string;
    expect(needs("27040", deck(NEBULA, ["27040", team]))).toEqual([]);
    expect(needs("27010", deck(NEBULA, ["27010", "27011"]))).toEqual([]);
    // Spider-UK counts himself, the next three are only cheaper or do more, Falcon's Champion hero is his own target.
    for (const id of ["27012", "30013", "08002", "21011", "46020"])
      expect(needs(id, deck(NEBULA, [id])), id).toEqual([]);
    expect(needs("29015", deck(heroNamed("Ms. Marvel"), ["29015"]))).toEqual([]);
    // "An X-Men character", "another Web-Warrior character": anyone's.
    for (const id of ["32012", "27049", "51022"]) expect(needs(id, deck(NEBULA, [id])), id).toEqual([]);
  });

  it("asks nothing of a hero who only lacks an exemption: Gilgamesh's extra cost for those who are no Eternal", () => {
    expect(needs("59025", deck(NEBULA, ["59025"]))).toEqual([]);
  });

  it("is quiet when the deck holds an ally of that title", () => {
    const x23 = POOL_CARDS.find((card) => card.type === "ally" && card.name === "X-23")!;
    expect(needs("43003", deck(NEBULA, ["43003", x23.id as string]))).toEqual([]);
  });

  it("says nothing of a card that is not an ally", () => {
    expect(needs("43008", deck(NEBULA, ["43008"]))).toEqual([]);
  });
});

describe("allyNeedsOf on a community pack's cards", () => {
  const vivian = ally("26003");
  const form = (over: object): AnyCard =>
    ({ ...cardsById.get("26002")!, id: "x.t.02", aspect: "basic", ...over }) as unknown as AnyCard;
  const withForm = (card: AnyCard, held: readonly string[]) =>
    allyNeedsOf(vivian, deck(NEBULA, ["26003", ...held]), {
      ...env,
      cardsById: new Map([...cardsById, ["x.t.02", card]]),
    });

  it("counts a form card of that name in the deck or the hero's own set, on either face, of the same type", () => {
    expect(withForm(form({}), ["x.t.02"])).toEqual([]);
    expect(withForm(form({ aspect: `hero:${NEBULA}` }), [])).toEqual([]);
    expect(withForm(form({}), [])).toMatchObject([{ kind: "form" }]);
    const suit = [{ name: "form", formType: "suit" }];
    expect(withForm(form({ keywords: suit, flipSide: undefined }), ["x.t.02"])).toMatchObject([{ kind: "form" }]);
  });

  it("counts the hero's own traits, either side, where the text takes the identity", () => {
    const attorney = (categories: readonly string[]) =>
      packAlly(readying({ categories, trait: "ATTORNEY", controller: "you" }));
    const either = attorney(["hero", "ally"]);
    expect(allyNeedsOf(either.card, deck(heroNamed("She-Hulk")), either.env)).toEqual([]);
    expect(allyNeedsOf(either.card, deck(NEBULA), either.env)).toMatchObject([{ names: ["ATTORNEY"] }]);
    const alliesOnly = attorney(["ally"]);
    expect(allyNeedsOf(alliesOnly.card, deck(heroNamed("She-Hulk")), alliesOnly.env)).toHaveLength(1);
  });

  it("reads an 'or' as one need any part meets, and as none when a part asks nothing of the deck", () => {
    const inPlay = (name: string) => ({
      kind: "exists",
      query: { categories: ["ally", "identity"], titled: { names: [name] } },
    });
    const either = packAlly(ifThen({ kind: "or", of: [inPlay("X-23"), inPlay("Thor")] }));
    expect(allyNeedsOf(either.card, deck(heroNamed("Thor")), either.env)).toEqual([]);
    expect(allyNeedsOf(either.card, deck(NEBULA), either.env)).toMatchObject([
      { kind: "character", names: ["X-23", "Thor"] },
    ]);
    const open = packAlly(ifThen({ kind: "or", of: [inPlay("X-23"), { kind: "form", form: "hero" }] }));
    expect(allyNeedsOf(open.card, deck(NEBULA), open.env)).toEqual([]);
  });

  it("reads the identity's traits from the printing the deck plays", () => {
    const withPrinting = (id: string, traits: readonly string[]) => {
      const main = cardsById.get(id)!;
      if (main.type !== "hero_identity") throw new Error(id);
      const printing = {
        id: "x.p.01",
        name: "Other",
        hero: { ...main.hero, traits },
        alterEgo: { id: "x.p.01b", traits },
      };
      const printed = { ...main, alternatePrintings: [printing] };
      return { ...env, cardsById: new Map([...cardsById, [id, printed as unknown as AnyCard]]) };
    };
    const other = { identityPrinting: cardId("x.p.01") };
    const wolverine = heroNamed("Wolverine");
    expect(allyNeedsOf(ally("32048"), deck(SPIDER_MAN, [], other), withPrinting(SPIDER_MAN, ["MUTANT"]))).toEqual([]);
    expect(allyNeedsOf(ally("32048"), deck(wolverine, [], other), withPrinting(wolverine, ["SPY"]))).toHaveLength(1);
  });

  it("leaves a trait a pack setting lifts alone: on, it is not asked for; off, the deck check says so itself", () => {
    const lifted = { "12014": ["identityTrait"] as const };
    for (const lifts of [{ on: lifted }, { off: lifted }])
      expect(allyNeedsOf(ally("12014"), deck(NEBULA, ["12014"]), { ...env, lifts })).toEqual([]);
    // A game records lifts only for the deck list's cards, so Cameo's planned ally is judged without them.
    expect(allyNeedsOf(ally("12014"), deck(NEBULA), { ...env, lifts: { on: lifted } })).toHaveLength(1);
  });

  it("reads Prerequisite as a play condition, met by any one of its traits", () => {
    const { card, env: pack } = packAlly({ kind: "draw" });
    const keywords = [{ name: "prerequisite", traits: ["DEFENDER", "AVENGER"] }];
    const defender = { ...card, keywords } as unknown as AnyCard;
    expect(allyNeedsOf(defender, deck(SPIDER_MAN), pack)).toEqual([]);
    expect(allyNeedsOf(defender, deck(NEBULA), pack)).toMatchObject([
      { kind: "identityTrait", names: ["DEFENDER", "AVENGER"], toPlay: true },
    ]);
  });

  it("says nothing of a play condition another player could meet", () => {
    const playOnlyIf = (query: object) => {
      const { card, env: pack } = packAlly({ kind: "draw" });
      const definition = { trigger: { kind: "constant", playOnlyIf: { kind: "exists", query } }, effects: [] };
      const abilities = { ...pack.abilities, "x.t.01.ability": definition } as unknown as AbilityRegistry;
      return allyNeedsOf(card, deck(NEBULA), { ...pack, abilities });
    };
    const x23 = { categories: ["identity", "ally"], name: "X-23" };
    expect(playOnlyIf(x23)).toEqual([]);
    expect(playOnlyIf({ ...x23, controller: "you" })).toMatchObject([{ names: ["X-23"], toPlay: true }]);
  });

  const ME = { kind: "controller" };
  const xForce = { categories: ["ally"], trait: "X-FORCE" };
  const inDiscard = { kind: "zoneCount", zone: "discard", player: ME, filter: xForce };
  const damage = (amount: object) => ({ kind: "dealDamage", target: { kind: "self" }, amount });
  const compare = (op: string, value: number) =>
    ifThen({ kind: "compare", left: inDiscard, op, right: { kind: "const", value } });
  const constant = (part: object) => ({ trigger: { kind: "constant", ...part } });
  const after = (on: object, over: object = {}) => ({ trigger: { kind: "response", on, ...over } });
  const mine = { ...xForce, controller: "you" };
  it.each<[string, { readonly trigger?: object; readonly effect?: unknown }]>([
    ["a villain by name", { effect: ifThen({ kind: "exists", query: { categories: ["villain"], name: "Venom" } }) }],
    ["a minion by trait", { effect: ifThen({ kind: "exists", query: { categories: ["minion"], trait: "CREATURE" } }) }],
    ["an ally or a minion", { effect: readying({ categories: ["ally", "minion"], name: "X-23" }) }],
    ["cards in hand, counted", { effect: damage({ kind: "handCount", player: ME, filter: xForce }) }],
    ["cards in the discard pile, counted", { effect: damage(inDiscard) }],
    ["a scenario area's cards, counted", { effect: damage({ kind: "scenarioAreaCount", filter: xForce }) }],
    ["no such card in the discard pile", { effect: compare("atMost", 0) }],
    ["at least one in the discard pile", { effect: compare("atLeast", 1) }],
    [
      "a query's own anyOf",
      { effect: readying({ anyOf: ["X-23", "Nebula"].map((name) => ({ categories: ["identity"], name })) }) },
    ],
    ["a query field it does not know", { effect: readying({ ...mine, exhausted: true }) }],
    ["an effect it does not know", { effect: { kind: "somethingNew", query: mine } }],
    ["any player's card", { effect: readying(xForce) }],
    ["an opponent's search", { effect: { kind: "findCard", query: xForce, owner: { kind: "eventPlayer" } } }],
    ["its own attack", after({ on: "attack", playerIs: "controller", sourceIs: xForce })],
    ["a card you play", after({ on: "cardPlayed", playerIs: "controller", targetIs: xForce })],
    [
      "a lost keyword",
      constant({
        keywordGrants: [{ keyword: { name: "toughness" }, loses: true, while: { kind: "exists", query: mine } }],
      }),
    ],
    ["a penalty", constant({ modifiers: [{ stat: "atk", amount: -1, while: { kind: "exists", query: mine } }] })],
  ])("says nothing about %s", (_, { trigger, effect }) => {
    const { card, env: pack } = packAlly(effect ?? { kind: "draw" });
    const definition = { ...pack.abilities["x.t.01.ability"], ...(trigger ? { trigger } : {}) };
    const abilities = { ...pack.abilities, "x.t.01.ability": definition } as unknown as AbilityRegistry;
    expect(allyNeedsOf(card, deck(NEBULA), { ...pack, abilities })).toEqual([]);
  });

  it("takes a card of either hero an ability names", () => {
    const query = { identitySetTitled: { names: ["X-23", "Nebula"] } };
    const { card, env: pack } = packAlly({ kind: "findCard", query, owner: ME });
    expect(allyNeedsOf(card, deck(NEBULA), pack)).toEqual([]);
    expect(allyNeedsOf(card, deck(SPIDER_MAN), pack)).toHaveLength(1);
  });

  it("counts another copy of the ally", () => {
    const { card, env: pack } = packAlly({ kind: "findCard", query: { ...xForce, trait: "TESTING" }, owner: ME });
    const tester = { ...card, traits: ["TESTING"] } as unknown as AnyCard;
    const cards = new Map([...pack.cardsById, ["x.t.01", tester]]);
    const copies = (quantity: number) =>
      allyNeedsOf(tester, deck(NEBULA, [], { cards: [{ cardId: tester.id as never, quantity }] }), {
        ...pack,
        cardsById: cards,
      });
    expect(copies(1)).toHaveLength(1);
    expect(copies(2)).toEqual([]);
  });

  it("counts the ally planned for Cameo, which is shuffled into the deck", () => {
    const planned = (id: string) => deck(SPIDER_MAN, ["58031", "56052"], { cameoAlly: cardId(id) });
    expect(needs("56052", deck(SPIDER_MAN, ["58031", "56052"]))).toHaveLength(1);
    // Spider-Woman is an Avenger.
    expect(needs("56052", planned("01011"))).toEqual([]);
  });

  it("counts the set-aside allies a card of the deck brings: New Recruits' X-Men", () => {
    const storm = heroNamed("Storm");
    expect(needs("36017", deck(storm, ["36017"]))).toHaveLength(1);
    expect(needs("36017", deck(storm, ["36017", "49020"]))).toEqual([]);
  });

  it("counts a trait the deck's own printing of the hero gives by its ability", () => {
    const main = cardsById.get(NEBULA)!;
    if (main.type !== "hero_identity") throw new Error(NEBULA);
    const hero = { ...main.hero, abilities: [{ id: "x.p.02.a" }] };
    const printing = { id: "x.p.02", name: "Other", hero, alterEgo: main.alterEgo };
    const printed = { ...main, alternatePrintings: [printing] } as unknown as AnyCard;
    const effects = [{ kind: "grantTraitUntil", trait: "AVENGER", until: "endOfRound", target: YOU }];
    const pack = {
      ...env,
      cardsById: new Map([...cardsById, [NEBULA, printed]]),
      abilities: {
        ...env.abilities,
        "x.p.02.a": { trigger: { kind: "action" }, effects },
      } as unknown as AbilityRegistry,
    };
    expect(allyNeedsOf(ally("12014"), deck(NEBULA), pack)).toHaveLength(1);
    expect(allyNeedsOf(ally("12014"), deck(NEBULA, [], { identityPrinting: cardId("x.p.02") }), pack)).toEqual([]);
  });

  it("says what each of two allies of one title lacks", () => {
    const other = { ...ally("12002"), id: "x.t.03", name: ally("43003").name } as unknown as AnyCard;
    const pack = { ...env, cardsById: new Map([...cardsById, ["x.t.03", other]]) };
    const lines = (cards: readonly string[]) => deckAllyNeedLines(deck(NEBULA, cards), pack);
    expect(lines(["43003", "x.t.03"])).toEqual([...lines(["43003"]), ...lines(["x.t.03"])]);
    expect(lines(["43003", "x.t.03"])).toHaveLength(2);
  });

  it("takes a grant it cannot read as giving the trait, but not one that takes it away", () => {
    const giant = ifThen({ kind: "hasTrait", of: YOU, trait: "GIANT" });
    const withGrant = (grant: object) => {
      const giver = { ...ally("01002"), id: "x.t.02", abilities: [{ id: "x.t.02.a" }] } as unknown as AnyCard;
      const { card, env: pack } = packAlly(giant, [giver]);
      const effects = [{ kind: "grantTraitUntil", trait: "GIANT", until: "endOfRound", ...grant }];
      const abilities = { ...pack.abilities, "x.t.02.a": { trigger: { kind: "action" }, effects } };
      return allyNeedsOf(card, deck(NEBULA, ["x.t.02"]), {
        ...pack,
        abilities: abilities as unknown as AbilityRegistry,
      });
    };
    expect(withGrant({ target: { kind: "each", query: { categories: ["character"] } } })).toEqual([]);
    expect(withGrant({ affects: { categories: ["character"] } })).toEqual([]);
    expect(withGrant({ target: YOU, loses: true })).toHaveLength(1);
  });

  it("looks for an ally of the hero's own name among the cards, not at the hero", () => {
    const find = packAlly({
      kind: "findCard",
      query: { categories: ["ally"], name: "X-23" },
      owner: { kind: "controller" },
    });
    const hero = heroNamed("X-23");
    const x23 = POOL_CARDS.find((card) => card.type === "ally" && card.name === "X-23")!.id as string;
    expect(allyNeedsOf(find.card, deck(hero), find.env)).toMatchObject([{ kind: "card", names: ["X-23"] }]);
    expect(allyNeedsOf(find.card, deck(hero, [x23]), find.env)).toEqual([]);
  });

  it("does not read a 'not' as a need", () => {
    const { card, env: pack } = packAlly(ifThen({ kind: "not", of: { kind: "faceNamed", of: YOU, name: "Angel" } }));
    expect(allyNeedsOf(card, deck(NEBULA), pack)).toEqual([]);
  });

  it("does not ask for what only chooses between two effects", () => {
    const giant = { kind: "hasTrait", of: YOU, trait: "GIANT" };
    const both = packAlly(ifThen(giant, { kind: "draw" }));
    expect(allyNeedsOf(both.card, deck(NEBULA), both.env)).toEqual([]);
    const one = packAlly(ifThen(giant));
    expect(allyNeedsOf(one.card, deck(NEBULA), one.env)).toHaveLength(1);
  });

  it("reads what a face is named, or its trait, only of your own identity", () => {
    for (const of of [{ kind: "eventTarget" }, { kind: "identityOf", player: { kind: "eventPlayer" } }])
      for (const condition of [
        { kind: "faceNamed", of, name: "Angel" },
        { kind: "hasTrait", of, trait: "GIANT" },
      ]) {
        const { card, env: pack } = packAlly(ifThen(condition));
        expect(allyNeedsOf(card, deck(NEBULA), pack)).toEqual([]);
      }
  });

  it("matches 'Black Panther/T'Challa' as the game does: that identity, or the T'Challa ally", () => {
    const { card, env: pack } = packAlly(
      readying({ categories: ["identity", "ally"], titled: { names: ["Black Panther/T'Challa"] } }),
    );
    const [tchalla, shuri] = ["T'Challa", "Shuri"].map(
      (name) => POOL_CARDS.find((one) => one.type === "hero_identity" && one.alterEgo.faceName === name)!.id as string,
    );
    expect(allyNeedsOf(card, deck(tchalla!), pack)).toEqual([]);
    expect(allyNeedsOf(card, deck(NEBULA, ["51002"]), pack)).toEqual([]);
    // Shuri is the other Black Panther, and has the T'Challa ally in her own set.
    expect(allyNeedsOf(card, deck(shuri!), pack)).toEqual([]);
    expect(allyNeedsOf(card, deck(NEBULA), pack)).toMatchObject([
      { kind: "character", names: ["Black Panther/T'Challa"] },
    ]);
  });
});

describe("the words", () => {
  it("does not claim more than the deck shows", () => {
    expect(allyNeedLines(ally("43003"), deck(NEBULA), env)).toEqual([
      "Honey Badger looks for X-23, who isn't in this deck. That part of the card works only if X-23 is at the table.",
    ]);
    expect(allyNeedLines(ally("06002"), deck(NEBULA), env)[0]).toContain("looks for Thor or Odinson,");
    expect(allyNeedLines(ally("51002"), deck(NEBULA), env)[0]).toContain(
      "looks for Black Panther cards, and this deck has none it can use.",
    );
    // She is a Web-Warrior card herself, and Forge wants a support: a plain "none" would be false.
    expect(allyNeedMark(ally("36022"), deck(NEBULA, ["36022", "36017"]), env)).toBe(
      "No X-Men or X-Force card it can use in this deck",
    );
    expect(allyNeedMark(ally("27010"), deck(NEBULA, ["27010"]), env)).toBe(
      "No Web-Warrior card it can use in this deck",
    );
    expect(allyNeedLines(ally("50036"), deck(NEBULA), env)[0]).toContain("looks for your suit form,");
    expect(allyNeedLines(ally("13002"), deck(NEBULA), env)).toEqual([
      "Ant-Man asks for an identity with the Giant or Tiny trait, and this deck's hero doesn't have it.",
    ]);
    expect(allyNeedMark(ally("43003"), deck(NEBULA), env)).toBe("Not in this deck: X-23");
    expect(allyNeedMark(ally("01002"), deck(NEBULA), env)).toBeNull();
  });

  it("says an ally that can't be played apart from one that only loses its ability, in both languages", async () => {
    const both = deck(NEBULA, ["12014", "32048", "27048"]);
    expect(allyNeedMark(ally("12014"), both, env)).toBe("Can't be played: this hero has no Avenger trait");
    expect(allyNeedMark(ally("32048"), both, env)).toBe("This hero has no Mutant or X-Men trait");
    expect(allyNeedLines(ally("27048"), both, env)).toEqual([
      "Ghost-Spider can't be played: no Web-Warrior card it can use in this deck.",
    ]);
    expect(deckAllyNeedLines(both, env)).toEqual([
      "Stinger and Ghost-Spider can't be played in this deck.",
      "Colossus asks for an identity with the Mutant or X-Men trait, and this deck's hero doesn't have it.",
    ]);
    useSpanish();
    try {
      await loadCardText("es");
      const es = { ...env, lang: "es" as const };
      expect(allyNeedMark(ally("12014"), both, es)).toBe("No se puede jugar: este héroe no tiene el rasgo Vengador");
      expect(deckAllyNeedLines(both, es)[0]).toMatch(/ no se pueden jugar en este mazo\.$/);
    } finally {
      useEnglish();
    }
  });

  it("writes a trait's small words as the cards do", () => {
    const { card, env: pack } = packAlly(ifThen({ kind: "hasTrait", of: YOU, trait: "HERO FOR HIRE" }));
    expect(allyNeedMark(card, deck(NEBULA), pack)).toBe("This hero has no Hero for Hire trait");
  });

  it("keeps two marks on one ally apart", () => {
    const { card, env: pack } = packAlly([
      readying({ categories: ["ally"], titled: { names: ["X-23"] } }),
      ifThen({ kind: "faceNamed", of: YOU, name: "Angel" }),
    ]);
    expect(allyNeedMark(card, deck(NEBULA), pack)).toBe("Not in this deck: X-23 · This hero isn't Angel");
  });

  it("says it in Spanish, with the name each face prints", async () => {
    useSpanish();
    try {
      await loadCardText("es");
      const es = { ...env, lang: "es" as const };
      expect(allyNeedLines(ally("43003"), deck(NEBULA), es)).toEqual([
        "Honey Tejón busca a X-23, que no está en este mazo. Esa parte de la carta solo funciona si X-23 está en la mesa.",
      ]);
      const mark = (id: string) => allyNeedMark(ally(id), deck(NEBULA), es);
      expect(mark("06002")).toBe("No está en este mazo: Thor u Odinson");
      expect(mark("42002")).toBe("Este héroe no es Ángel o Arcángel");
      expect(mark("32032")).toBe("Este héroe no tiene la forma Sólida o En fase");
      expect(mark("34003")).toBe("No está en este mazo: Fuerza Fénix");
      expect(mark("21005")).toBe("Este héroe no tiene la forma de energía");
      expect(mark("32048")).toBe("Este héroe no tiene el rasgo Mutante o Patrulla-X");
    } finally {
      useEnglish();
    }
  });

  it("says one ally in a sentence, and any number of them in one line of the same length", () => {
    const X23_ONLY = deckAllyNeedLines(deck(NEBULA, ["58031"], { cameoAlly: cardId("43003") }), env);
    expect(X23_ONLY).toEqual(allyNeedLines(ally("43003"), deck(NEBULA), env));
    const two = deck(NEBULA, ["58031", "06002"], { cameoAlly: cardId("43003") });
    expect(deckAllyNeedLines(two, env)).toEqual(["Lady Sif and Honey Badger look for things this deck doesn't have."]);
    const four = deck(NEBULA, ["58031", "06002", "25003", "51002"], { cameoAlly: cardId("43003") });
    expect(deckAllyNeedLines(four, env)).toEqual([
      "Lady Sif, Annabelle Riggs and 2 more look for things this deck doesn't have.",
    ]);
    useSpanish();
    try {
      expect(deckAllyNeedLines(four, { ...env, lang: "es" })[0]).toMatch(
        / y 2 más buscan cosas que este mazo no tiene\.$/,
      );
    } finally {
      useEnglish();
    }
  });

  it("says an ally both in the deck and planned for Cameo once, and a plan only while Cameo is in the deck", () => {
    const both = deck(NEBULA, ["58031", "43003"], { cameoAlly: cardId("43003") });
    expect(deckAllyNeedLines(both, env)).toHaveLength(1);
    expect(deckAllyNeedLines(both, env)[0]).toContain("Honey Badger looks for X-23");
    expect(deckAllyNeedLines(deck(NEBULA, [], { cameoAlly: cardId("43003") }), env)).toEqual([]);
  });

  it("finds exactly these official allies in a deck of none of their heroes", () => {
    const found = POOL_CARDS.filter(
      (card) => card.type === "ally" && allyNeedsOf(card, deck(SPIDER_MAN), env).length > 0,
    ).map((card) => `${card.id} ${card.name}`);
    expect(found).toMatchInlineSnapshot(`
      [
        "06002 Lady Sif",
        "08011 Agent Coulson",
        "12002 Wasp",
        "13002 Ant-Man",
        "16019 Rocket Raccoon",
        "16047 Groot",
        "18019 Drax",
        "19020 Gamora",
        "21005 Blue Marvel",
        "21065 Martinex",
        "22002 Gamora",
        "26003 Vivian",
        "25003 Annabelle Riggs",
        "27010 Silk",
        "27011 Spider-Man",
        "27017 Spider-Man",
        "27040 Monica Chang",
        "27046 Agent 13",
        "27048 Ghost-Spider",
        "28010 The Locust",
        "29015 Falcon",
        "29022 Agent 13",
        "29033 Bombshell",
        "29034 Wasp",
        "29035 Pinpoint",
        "30002 Captain Americat",
        "30012 Lady Spider",
        "30020 Scarlet Spider",
        "30021 SP//dr",
        "31003 VEN#m",
        "31015 Spider-Man Noir",
        "31021 Spider-Ham",
        "31022 Spider-Man",
        "32032 Lockheed",
        "32048 Colossus",
        "33002 Phoenix",
        "33019 Angel",
        "34003 Cyclops",
        "34021 Storm",
        "35021 Colossus",
        "35033 Longshot",
        "36017 Pixie",
        "36022 Forge",
        "38012 Armor",
        "40014 Caliban",
        "40015 Fantomex",
        "41018 Pete Wisdom",
        "42002 Psylocke",
        "42011 Elixir",
        "43003 Honey Badger",
        "45021 Marrow",
        "45042 Tempus",
        "46003 Snow Clone",
        "46013 Glob",
        "46019 Shadowcat",
        "47018 Synch",
        "48002 Daytripper",
        "49021 White Queen",
        "49033 Surge",
        "49034 Anole",
        "49035 Bling!",
        "49036 Indra",
        "50036 Maria Hill",
        "50047 Agent Coulson",
        "51002 T'Challa",
        "54013 Deathlok",
        "54032 White Widow",
        "56052 Iron Lad",
        "60007 Elektra",
        "60020 Cloak",
        "60021 Dagger",
        "61025 Hellcat",
      ]
    `);
  });
});
