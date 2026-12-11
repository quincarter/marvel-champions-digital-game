import { describe, expect, test } from "vitest";
import { cardFaceKeyOf, cardFaceOfKey, identityFaceKeyOf } from "./identity-face-key.js";

describe("identity face keys (#1424)", () => {
  test("the hero face is the plain card id; the alter ego and each additional hero form have a key of their own", () => {
    expect(identityFaceKeyOf("12001a", { form: "hero", heroFormIndex: 0 })).toBe("12001a");
    expect(identityFaceKeyOf("12001a", { form: "hero", heroFormIndex: 1 })).toBe("12001a#hero1");
    expect(identityFaceKeyOf("12001a", { form: "alterEgo", heroFormIndex: null })).toBe("12001a#alterEgo");
  });

  test("a key reads back as its card and face, and a plain id as itself", () => {
    expect(cardFaceOfKey("12001a#alterEgo")).toEqual({ cardId: "12001a", face: { kind: "alterEgo" } });
    expect(cardFaceOfKey("12001a#hero1")).toEqual({ cardId: "12001a", face: { kind: "heroForm", index: 1 } });
    for (const id of ["01005", "my-pack:hero-1", "odd#id", "odd#hero0"])
      expect(cardFaceOfKey(id)).toEqual({ cardId: id });
    for (const key of ["12001a", "12001a#alterEgo", "12001a#hero2"])
      expect(cardFaceKeyOf(cardFaceOfKey(key))).toBe(key);
  });
});
