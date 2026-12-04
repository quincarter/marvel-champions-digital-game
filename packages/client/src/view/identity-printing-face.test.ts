import { afterEach, describe, expect, test } from "vitest";
import { cardId, trait, type AnyCard, type HeroIdentityCard } from "@mc/content";
import { artFor, setPackArtResolver } from "../art/art-source.js";
import { POOL_CARDS } from "../content/pool.js";
import { identityOptions } from "./deck-builder-model.js";
import { faceModelOf } from "./generated-face-model.js";
import { cardForFace } from "./identity-printing-face.js";
import { cardInspectModel } from "./inspect-model.js";

const base = identityOptions(POOL_CARDS)[0]!;
const identity: HeroIdentityCard = {
  ...base,
  alternatePrintings: [{ id: cardId("x.t.1g"), name: "Guardian", hp: 12, hero: { thw: 3, traits: [trait("kree")] } }],
};

afterEach(() => setPackArtResolver(() => null));

describe("a hero face naming an identity printing (issue #1186)", () => {
  test("cardForFace gives the printing's record, and leaves every other face and card alone", () => {
    const printed = cardForFace(identity, { kind: "hero", printing: "x.t.1g" });
    expect(printed.hp).toBe(12);
    expect(printed.hero.thw).toBe(3);
    expect(printed.id).toBe(identity.id);
    expect(cardForFace(identity, { kind: "hero" })).toBe(identity);
    expect(cardForFace(identity, { kind: "alterEgo" })).toBe(identity);
    expect(cardForFace(identity, { kind: "alterEgo", printing: "x.t.1g" }).hp).toBe(12);
    expect(cardForFace(identity, { kind: "hero", printing: "x.t.unknown" })).toBe(identity);
    const other = { id: "01020", type: "event" } as unknown as AnyCard;
    expect(cardForFace(other, { kind: "hero", printing: "x.t.1g" })).toBe(other);
  });

  test("is idempotent on a record the game already seats as the printing", () => {
    const seated = cardForFace(identity, { kind: "hero", printing: "x.t.1g" });
    expect(cardForFace(seated, { kind: "hero", printing: "x.t.1g" })).toEqual(seated);
  });

  test("the inspect model and the generated face read the printing's traits and stats", () => {
    const face = { kind: "hero", printing: "x.t.1g" } as const;
    expect(cardInspectModel(identity, face).traits).toContain("KREE");
    expect(cardInspectModel(identity, { kind: "hero" }).traits).not.toContain("KREE");
    const stats = faceModelOf(identity, face).stats;
    expect(stats.find((stat) => stat.label === "THW")?.value).toBe("3");
    expect(stats.find((stat) => stat.label === "HP")?.value).toBe("12");
  });

  test("artFor draws the picture filed under the printing's code, else the identity's", () => {
    const face = { kind: "hero", printing: "x.t.1g" } as const;
    const plain = artFor(identity, { kind: "hero" });
    expect(artFor(identity, face)).toEqual(plain);
    setPackArtResolver((code) =>
      code === "x.t.1g" ? { key: "art:pack:t@1/cards/en/x.t.1g.webp", url: "blob:g" } : null,
    );
    expect(artFor(identity, face)?.url).toBe("blob:g");
    expect(artFor(identity, { kind: "hero" })).toEqual(plain);
  });
});

describe("a paired printing's alter-ego face (The Thing's 01c/01d, issue #1186)", () => {
  const paired: HeroIdentityCard = {
    ...base,
    alternatePrintings: [
      {
        id: cardId("x.t.01c"),
        name: "Guardian",
        hero: { traits: [trait("guardian")] },
        alterEgo: { id: cardId("x.t.01d"), traits: [trait("pilot")], rec: 5 },
      },
      { id: cardId("x.t.01e"), name: "Hero only", hero: { traits: [trait("kree")] } },
    ],
  };
  const pairedFace = { kind: "alterEgo", printing: "x.t.01c" } as const;
  const pictures = (code: string) =>
    code === "x.t.01c" || code === "x.t.01d"
      ? { key: `art:pack:t@1/cards/en/${code}.webp`, url: `blob:${code}` }
      : null;

  test("the alter-ego face draws the pair's own picture, and the main one without a pair or a printing", () => {
    const plain = artFor(paired, { kind: "alterEgo" });
    setPackArtResolver(pictures);
    expect(artFor(paired, pairedFace)?.url).toBe("blob:x.t.01d");
    expect(artFor(paired, { kind: "hero", printing: "x.t.01c" })?.url).toBe("blob:x.t.01c");
    expect(artFor(paired, { kind: "alterEgo" })).toEqual(plain);
    expect(artFor(paired, { kind: "alterEgo", printing: "x.t.01e" })).toEqual(plain);
  });

  test("hover, Inspect and the generated face read the pair's alter-ego data", () => {
    expect(cardForFace(paired, pairedFace).alterEgo.rec).toBe(5);
    expect(cardInspectModel(paired, pairedFace).traits).toContain("PILOT");
    expect(cardInspectModel(paired, { kind: "alterEgo" }).traits).not.toContain("PILOT");
    expect(cardInspectModel(paired, { kind: "alterEgo", printing: "x.t.01e" }).traits).not.toContain("PILOT");
    expect(faceModelOf(paired, pairedFace).stats.find((stat) => stat.label === "REC")?.value).toBe("5");
  });
});
