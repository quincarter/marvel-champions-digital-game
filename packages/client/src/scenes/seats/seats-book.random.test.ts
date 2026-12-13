import { expect, test } from "vitest";
import type { DeckOption } from "../../view/deck-list-model.js";
import type { SeatOption } from "../../view/seats.js";
import { initialSetupDraft } from "../../view/setup-draft.js";
import { SeatsBook } from "./seats-book.js";

const built = (id: string, identityCardId: string): DeckOption =>
  ({
    deck: { id, name: id, identityCardId, aspects: [], cards: [], source: { kind: "userBuilt", createdAt: "" } },
    identityName: id,
    seatable: true,
  }) as unknown as DeckOption;

test("Random never takes the deck another seat already has, which the roster does not mark as blocked (#1424)", () => {
  const book = new SeatsBook();
  book.draft = { ...initialSetupDraft({ scenarioId: "rhino", seatDeckId: "a", seed: 1 }), activeSeatIndex: 1 };
  const seating = new Map<string, SeatOption>([
    ["a", { deckId: "a", seated: true, blockedBy: null, warning: null }],
    ["b", { deckId: "b", seated: false, blockedBy: null, warning: null }],
  ]);
  const options = [built("a", "01019a"), built("b", "01029a")];
  expect(book.randomCandidates(options, seating, null, "build").map((one) => one.deckId)).toEqual(["b"]);
});
