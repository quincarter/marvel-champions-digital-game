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
