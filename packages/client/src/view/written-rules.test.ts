/** The words beside a card's picture follow the scan being shown (issues #1539, #1655). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cardId, deckId, type Deck } from "@mc/content";
import { currentCardsById } from "../content/pool.js";
import { setCoreArtStyle } from "../art/art-source.js";
import { deckCheckPageModel } from "./deck-check-page-model.js";
import { cardInspectModel, writtenRulesOf } from "./inspect-model.js";

// The page model takes one color function from a module that draws with Phaser, which needs a browser.
vi.mock("../ui/deck-stats-widgets.js", () => ({ costPipColor: () => 0 }));

afterEach(() => setCoreArtStyle("original"));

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
    setCoreArtStyle("original");
    expect(rules()).toMatch(/^Attach to a minion/);
    expect(caption()).toMatch(/^Attach to a minion/);
  });

  it("prints the V2 scan's wording while that scan shows, in Deck check's captions too", () => {
    setCoreArtStyle("v2");
    expect(rules()).toMatch(/^When Played: Attach to a minion/);
    expect(caption()).toMatch(/^When Played: Attach to a minion/);
  });
});
