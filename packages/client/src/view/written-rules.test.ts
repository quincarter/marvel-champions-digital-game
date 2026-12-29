/** The words beside a card's picture follow the scan being shown (issues #1539, #1655). */
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cardId, deckId, type Deck } from "@mc/content";
import { currentCardsById } from "../content/pool.js";
import { setCardArtStyle } from "../art/art-source.js";
import { loadV2Text } from "../art/v2-text.js";
import { deckCheckPageModel } from "./deck-check-page-model.js";
import { cardInspectModel, writtenRulesOf } from "./inspect-model.js";

beforeAll(() => loadV2Text("en"));
afterEach(() => setCardArtStyle("original"));

const spiderTracer = currentCardsById().get("01007")!;
const rules = () => writtenRulesOf(cardInspectModel(spiderTracer, { kind: "front" }));

const deck: Deck = {
  id: deckId("d"),
  name: "Web",
  identityCardId: cardId("01001a"),
  aspects: ["justice"],
  cards: [{ cardId: cardId("01007"), quantity: 2 }],
  poolVersion: "test",
  source: { kind: "userBuilt", createdAt: "2026-12-23T00:00:00.000Z" },
};
const caption = () =>
  deckCheckPageModel({
    deck,
    verdict: undefined,
    wide: true,
    inFlow: false,
    canStart: false,
    typeFilter: "upgrade",
    deckSort: "type",
    pictureOf: () => null as never,
    backLabel: "",
    cardScale: 1,
    desktop: true,
    backGlyph: undefined,
    tabsGlyph: undefined,
  }).model.cards.groups[0]!.cells[0]!.rules;

describe("writtenRulesOf", () => {
  it("prints the original wording with the original scans", () => {
    setCardArtStyle("original");
    expect(rules()).toMatch(/^Attach to a minion/);
    expect(caption()).toMatch(/^Attach to a minion/);
  });

  it("prints the V2 scan's wording while that scan shows, in Deck check's captions too", () => {
    setCardArtStyle("v2");
    expect(rules()).toMatch(/^When Played: Attach to a minion/);
    expect(caption()).toMatch(/^When Played: Attach to a minion/);
  });
});
