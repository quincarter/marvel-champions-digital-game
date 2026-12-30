import { describe, expect, it } from "vitest";
import { PLAYABLE_CARDS } from "../data/index.js";
import { exportDecklistText } from "../import/to-text.js";
import { parseDecklistText } from "../import/from-text.js";
import type { AnyCard, HeroIdentityCard } from "./cards/index.js";
import { trait } from "./common.js";
import { abilityId, cardId } from "./ids.js";
import {
  alterEgoPrintingPictureCode,
  heroFacePictureCode,
  identityPrintingChoices,
  withIdentityPrinting,
  withPackPrintings,
  type IdentityPrinting,
} from "./identity-printings.js";
import { validateCard } from "./validation.js";

/** Issue #1186: alternate identity printings a deck chooses, each with its own hero face data. */
const SPIDER = PLAYABLE_CARDS.find((card) => card.id === "01001a") as HeroIdentityCard;

/** The Guardian Thing's shape: only the traits change. */
const TRAITS_ONLY: IdentityPrinting = {
  id: cardId("x.test.01g"),
  name: "Guardian",
  hero: { traits: [trait("Guardian"), trait("Avenger")] },
};
/** A Future Foundation face's shape: the whole hero face, hit points and subtitle. */
const WHOLE_FACE: IdentityPrinting = {
  id: cardId("x.test.01f"),
  name: "Future Foundation",
  subtitle: "New FF",
  hp: 12,
  hero: {
    faceName: "Spider-Man (FF)",
    atk: 1,
    thw: 3,
    def: 2,
    handSize: 6,
    traits: [trait("Future Foundation")],
    text: { printed: "Action: draw 1 card.", current: "Action: draw 1 card." },
    abilities: [{ id: abilityId("x.test.01f.lab-work") }],
    keywords: [],
  },
};
const WITH_PRINTINGS: HeroIdentityCard = { ...SPIDER, alternatePrintings: [TRAITS_ONLY, WHOLE_FACE] };

describe("identity printings: schema", () => {
  it("accepts a traits-only printing and a whole hero face", () => {
    expect(validateCard(WITH_PRINTINGS).errors).toEqual([]);
  });

  it("refuses a printing without its own code or name, a repeated code, and bad field values", () => {
    const bad = {
      ...SPIDER,
      alternatePrintings: [
        { id: SPIDER.id, name: "" },
        { ...TRAITS_ONLY },
        { ...TRAITS_ONLY, name: "Again" },
        { id: "x.test.01h", name: "Broken", hp: 0, hero: { atk: -1, handSize: 0, traits: "TECH", faceName: "" } },
        { id: "x.test.01i", name: "Clash", hero: { abilities: [SPIDER.alterEgo.abilities[0]] } },
      ],
    } as unknown as AnyCard;
    const errors = validateCard(bad).errors.join("\n");
    expect(errors).toMatch(/needs its own code, not the identity's/);
    expect(errors).toMatch(/needs a name/);
    expect(errors).toMatch(/x\.test\.01g is listed twice/);
    expect(errors).toMatch(/hp must be a positive whole number/);
    expect(errors).toMatch(/hero atk must be a non-negative whole number/);
    expect(errors).toMatch(/hero handSize must be a positive whole number/);
    expect(errors).toMatch(/hero traits must be a list of traits/);
    expect(errors).toMatch(/hero faceName must not be empty/);
    expect(errors).toMatch(/is also on another face/);
    expect(validateCard({ ...SPIDER, alternatePrintings: [] } as AnyCard).errors.join()).toMatch(/at least one/);
  });

  it("refuses a printing with the code of the identity's second hero form, whose picture that is", () => {
    const printing = (id: string) =>
      validateCard({
        ...SPIDER,
        additionalHeroForms: [{ ...SPIDER.hero, abilities: [] }],
        alternatePrintings: [{ ...TRAITS_ONLY, id: cardId(id) }],
      }).errors.filter((error) => error.includes("hero forms"));
    expect(printing("01001c")).toHaveLength(1);
    expect(printing("01001d")).toEqual([]);
  });
});

describe("identity printings: the seated record", () => {
  it("replaces only what a printing gives, and keeps the identity's id, alter-ego and deck references", () => {
    const guardian = withIdentityPrinting(WITH_PRINTINGS, "x.test.01g")!;
    expect(guardian.id).toBe(SPIDER.id);
    expect(guardian.hero.traits).toEqual(["GUARDIAN", "AVENGER"]);
    expect(guardian.hero.atk).toBe(SPIDER.hero.atk);
    expect(guardian.hero.abilities).toEqual(SPIDER.hero.abilities);
    expect(guardian.hp).toBe(SPIDER.hp);
    expect(guardian.alterEgo).toBe(SPIDER.alterEgo);

    const ff = withIdentityPrinting(WITH_PRINTINGS, "x.test.01f")!;
    expect(ff.hero).toMatchObject({ faceName: "Spider-Man (FF)", atk: 1, thw: 3, def: 2, handSize: 6 });
    expect(ff.hero.abilities.map((ref) => ref.id)).toEqual(["x.test.01f.lab-work"]);
    expect(ff.hp).toBe(12);
    expect(ff.subtitle).toBe("New FF");
    expect(ff.obligationCardId).toBe(SPIDER.obligationCardId);
    expect(withIdentityPrinting(WITH_PRINTINGS, "x.test.99")).toBeUndefined();
  });

  it("lists the deck builder's choices, the main printing first, and none for an identity with one printing", () => {
    const choices = identityPrintingChoices(WITH_PRINTINGS);
    expect(choices.map((choice) => [choice.id, choice.name])).toEqual([
      [null, SPIDER.hero.faceName],
      ["x.test.01g", "Guardian"],
      ["x.test.01f", "Future Foundation"],
    ]);
    expect(choices[2]!.card.hero.handSize).toBe(6);
    expect(identityPrintingChoices(SPIDER)).toEqual([]);
    expect(identityPrintingChoices(undefined)).toEqual([]);
  });
});

describe("identity printings: decklist text", () => {
  const pool = PLAYABLE_CARDS.map((card) => (card.id === SPIDER.id ? WITH_PRINTINGS : card));

  it("exports the chosen printing and imports it back", () => {
    const text = exportDecklistText(
      {
        identityCardId: SPIDER.id,
        aspects: ["justice"],
        cards: [{ cardId: cardId("01005"), quantity: 2 }],
        identityPrinting: cardId("x.test.01g"),
      },
      pool,
    );
    expect(text).toContain("Printing: Guardian (x.test.01g)");
    const back = parseDecklistText(text, pool);
    expect(back.ok && back.identityPrinting).toBe("x.test.01g");
    const byName = parseDecklistText(text.replace(" (x.test.01g)", "").replace("Guardian", "guardian"), pool);
    expect(byName.ok && byName.identityPrinting).toBe("x.test.01g");
  });

  it("imports a deck without a printing line as the main printing, and refuses an unknown printing", () => {
    const plain = parseDecklistText("Hero: Spider-Man (01001a)\nAspect: Justice\n2x Web-Shooter\n", pool);
    expect(plain.ok && "identityPrinting" in plain).toBe(false);
    const unknown = parseDecklistText(
      "Hero: Spider-Man (01001a)\nPrinting: Nope\nAspect: Justice\n2x Web-Shooter\n",
      pool,
    );
    expect(!unknown.ok && unknown.problems.map((p) => p.code)).toContain("unknown_printing");
  });
});

describe("identity printings: a pack printing a base-game identity", () => {
  it("merges onto the identity it names, once, and leaves every other card and the printed pool alone", () => {
    const merged = withPackPrintings(PLAYABLE_CARDS, [
      { ...WHOLE_FACE, identityCardId: SPIDER.id },
      { ...TRAITS_ONLY, identityCardId: cardId("99999a") },
    ]);
    const spider = merged.find((card) => card.id === SPIDER.id) as HeroIdentityCard;
    expect(spider.alternatePrintings).toEqual([WHOLE_FACE]);
    expect(withIdentityPrinting(spider, "x.test.01f")?.hp).toBe(12);
    expect(SPIDER.alternatePrintings).toBeUndefined();
    expect(merged.filter((card) => card !== SPIDER && card.id !== SPIDER.id)).toHaveLength(PLAYABLE_CARDS.length - 1);
    expect(withPackPrintings(merged, [{ ...WHOLE_FACE, identityCardId: SPIDER.id }])).toBe(merged);
    expect(withPackPrintings(PLAYABLE_CARDS, [])).toBe(PLAYABLE_CARDS);
  });

  it("files a seated printing's hero face picture under the printing's code", () => {
    expect(heroFacePictureCode("01001a", "x.test.01f")).toBe("x.test.01f");
    expect(heroFacePictureCode("01001a")).toBe("01001a");
  });
});

describe("identity printings: a paired printing's alter-ego face (The Thing's 01c/01d)", () => {
  /** The Guardian Thing's shape: hero 01c changes traits, alter-ego 01d is its own picture with the same data. */
  const PAIRED: IdentityPrinting = {
    id: cardId("x.test.01c"),
    name: "Guardian",
    hero: { traits: [trait("Guardian"), trait("Stone")] },
    alterEgo: { id: cardId("x.test.01d") },
  };
  /** A pair whose alter-ego face also changes data. */
  const PAIRED_DATA: IdentityPrinting = {
    id: cardId("x.test.01e"),
    name: "Pilot",
    alterEgo: { id: cardId("x.test.01f"), faceName: "Peter (Pilot)", rec: 4, traits: [trait("Pilot")] },
  };
  const PAIRED_CARD: HeroIdentityCard = { ...SPIDER, alternatePrintings: [PAIRED, PAIRED_DATA, TRAITS_ONLY] };

  it("validates a paired printing, and refuses an alter-ego part without its own code or with bad fields", () => {
    expect(validateCard(PAIRED_CARD).errors).toEqual([]);
    const bad = {
      ...SPIDER,
      alternatePrintings: [
        { id: "x.test.01c", name: "No code", alterEgo: { rec: 2 } },
        { id: "x.test.01e", name: "Same code", alterEgo: { id: "x.test.01e" } },
        { id: "x.test.01g", name: "Reused", alterEgo: { id: "x.test.01e" } },
        {
          id: "x.test.01h",
          name: "Bad fields",
          alterEgo: { id: "x.test.01i", rec: -1, handSize: 0, faceName: "", abilities: [SPIDER.hero.abilities[0]] },
        },
        { id: "x.test.01j", name: "Not an object", alterEgo: "x.test.01k" },
      ],
    } as unknown as AnyCard;
    const errors = validateCard(bad).errors.join("\n");
    expect(errors).toMatch(/x\.test\.01c alterEgo needs an id/);
    expect(errors).toMatch(/x\.test\.01e alterEgo needs its own code/);
    expect(errors).toMatch(/x\.test\.01g alterEgo code x\.test\.01e is already used/);
    expect(errors).toMatch(/alterEgo rec must be a non-negative whole number/);
    expect(errors).toMatch(/alterEgo handSize must be a positive whole number/);
    expect(errors).toMatch(/alterEgo faceName must not be empty/);
    expect(errors).toMatch(/alterEgo ability .* is also on a hero face/);
    expect(errors).toMatch(/x\.test\.01j alterEgo must be an object/);
  });

  it("seats the printing's alter-ego fields, keeps the main face's otherwise, and leaves the picture code out", () => {
    const guardian = withIdentityPrinting(PAIRED_CARD, "x.test.01c")!;
    expect(guardian.alterEgo).toEqual(SPIDER.alterEgo);
    expect("id" in guardian.alterEgo).toBe(false);
    const pilot = withIdentityPrinting(PAIRED_CARD, "x.test.01e")!;
    expect(pilot.alterEgo).toMatchObject({ faceName: "Peter (Pilot)", rec: 4, traits: ["PILOT"] });
    expect(pilot.alterEgo.handSize).toBe(SPIDER.alterEgo.handSize);
    expect(pilot.alterEgo.abilities).toEqual(SPIDER.alterEgo.abilities);
    expect(pilot.hero).toEqual(SPIDER.hero);
    // Applying it again to the seated record changes nothing (a client applies it to a seated identity too).
    expect(withIdentityPrinting(pilot, "x.test.01e")).toEqual(pilot);
  });

  it("files the alter-ego picture under the pair's alter-ego code, and the main one otherwise", () => {
    expect(alterEgoPrintingPictureCode(PAIRED_CARD, "x.test.01c")).toBe("x.test.01d");
    expect(alterEgoPrintingPictureCode(PAIRED_CARD, "x.test.01g")).toBeUndefined();
    expect(alterEgoPrintingPictureCode(PAIRED_CARD)).toBeUndefined();
    expect(alterEgoPrintingPictureCode(PAIRED_CARD, "x.test.99")).toBeUndefined();
  });
});
