import { describe, expect, it } from "vitest";
import { cardId, deckId, type Deck } from "@mc/content";
import { currentCardsById } from "../../content/pool.js";
import { setCameoAlly } from "../../view/cameo.js";
import { cameoPickerModel, cameoSectionModel, type CameoModelEnv } from "./model-cameo.js";

const env: CameoModelEnv = {
  cardsById: currentCardsById(),
  lang: "en",
  scan: (_source, missing) => ({ missing, src: null }),
};

const deck: Deck = {
  id: deckId("d"),
  name: "Cameo",
  identityCardId: cardId("58001a"),
  aspects: ["leadership"],
  cards: [{ cardId: cardId("58031"), quantity: 1 }],
  poolVersion: "test",
  source: { kind: "userBuilt", createdAt: "2026-12-23T00:00:00.000Z" },
};

describe("the builder's Cameo ally models (issue #1655)", () => {
  it("has no section without Cameo, and says none is chosen with it", () => {
    expect(cameoSectionModel({ ...deck, cards: [] }, env)).toBeNull();
    expect(cameoSectionModel(deck, env)!.ally).toBeNull();
  });

  it("shows the chosen ally with its hero and marks it in the picker", () => {
    const planned = setCameoAlly(deck, cardId("01002"));
    expect(cameoSectionModel(planned, env)!.ally).toMatchObject({ cardId: "01002", hero: "Spider-Man (Peter Parker)" });
    const marked = cameoPickerModel(planned, "", env).options.filter((option) => option.selected);
    expect(marked.map((option) => option.id)).toEqual(["01002"]);
  });

  it("searches by the ally's name and by the hero's, forgiving a typo and accents", () => {
    const all = cameoPickerModel(deck, "", env).options;
    expect(all.length).toBeGreaterThan(30);
    const ids = (query: string) => cameoPickerModel(deck, query, env).options.map((option) => option.id);
    expect(ids("black cat")[0]).toBe("01002");
    expect(ids("blak cát")).toContain("01002");
    expect(ids("peter parker")).toContain("01002");
    expect(ids("zzzzqq")).toEqual([]);
  });
});
