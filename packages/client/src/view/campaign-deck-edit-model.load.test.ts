import { describe, expect, it } from "vitest";
import type { CampaignGrant } from "@mc/engine";
import type { CardId, DeckContents } from "@mc/content";
import { loadIntoCampaignSeat } from "./campaign-deck-edit-model.js";

const id = (raw: string): CardId => raw as CardId;
const grant = (cardId: string, extra: Partial<CampaignGrant> = {}): CampaignGrant => ({
  cardId: id(cardId),
  permanence: "campaign",
  grantedAtNodeId: "node-1",
  ...extra,
});

const seatDeck: DeckContents = {
  identityCardId: id("hero"),
  aspects: ["justice"],
  cards: [
    { cardId: id("own-a"), quantity: 2 },
    { cardId: id("tech"), quantity: 1 },
    { cardId: id("reward"), quantity: 2 },
  ],
};

describe("loadIntoCampaignSeat (issue #1150; MC10 p. 3)", () => {
  it("takes the loaded deck's aspects and cards, keeping the seat's identity", () => {
    const out = loadIntoCampaignSeat(
      seatDeck,
      { aspects: ["aggression"], cards: [{ cardId: id("own-b"), quantity: 3 }] },
      [],
    );
    expect(out).toEqual({ identityCardId: "hero", aspects: ["aggression"], cards: [{ cardId: "own-b", quantity: 3 }] });
  });

  it("carries a must-keep granted line over whole, never doubled by the loaded deck's copies", () => {
    const loaded = {
      aspects: ["leadership" as const],
      cards: [
        { cardId: id("tech"), quantity: 1 },
        { cardId: id("own-b"), quantity: 2 },
      ],
    };
    const out = loadIntoCampaignSeat(seatDeck, loaded, [grant("tech")]);
    expect(out.cards).toEqual([
      { cardId: "own-b", quantity: 2 },
      { cardId: "tech", quantity: 1 },
    ]);
  });

  it("carries each included reward copy over on top of the loaded deck's own copies, and leaves a left-out reward out", () => {
    const loaded = { aspects: ["justice" as const], cards: [{ cardId: id("reward"), quantity: 1 }] };
    const included = loadIntoCampaignSeat(seatDeck, loaded, [grant("reward", { optional: true })]);
    expect(included.cards).toEqual([{ cardId: "reward", quantity: 2 }]);
    const leftOut = loadIntoCampaignSeat(
      { ...seatDeck, cards: seatDeck.cards.filter((line) => line.cardId !== "reward") },
      loaded,
      [grant("reward", { optional: true, leftOut: true })],
    );
    expect(leftOut.cards).toEqual([{ cardId: "reward", quantity: 1 }]);
  });

  it("drops the seat's own copies of a reward title, keeping only the reward copies", () => {
    // The seat holds 2 copies of the reward title: 1 is the reward, 1 the player chose. Only the reward comes over.
    const out = loadIntoCampaignSeat(seatDeck, { aspects: ["justice"], cards: [] }, [
      grant("reward", { optional: true }),
    ]);
    expect(out.cards).toEqual([{ cardId: "reward", quantity: 1 }]);
  });
});
