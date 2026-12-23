import { afterEach, expect, test, vi } from "vitest";
import type { Deck } from "@mc/content";
import { preconDecks } from "../../view/deck-list-model.js";
import { SCENES } from "../keys.js";

const h = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} }, GameObjects: {} } }));
vi.mock("../../session.js", () => ({ deckStorage: () => ({ list: h.list }) }));
// Only its record key is used here; the module itself draws through the UI kit.
vi.mock("../decks/decks-list-model.js", () => ({
  keyOf: (deck: Deck) =>
    deck.source.kind === "precon"
      ? { kind: "starter", starterDeckId: deck.source.starterDeckId }
      : { kind: "custom", deckId: deck.id },
}));

const { readStatsDecks, showcaseFromStats } = await import("./deck-showcase.js");
const mine = { ...preconDecks()[0]!, id: "deck-1", source: { kind: "userBuilt", createdAt: "" } } as unknown as Deck;

afterEach(() => vi.clearAllMocks());

test("the precons and the saved decks are found by the Decks tab's keys", async () => {
  h.list.mockResolvedValue([mine]);
  const decks = await readStatsDecks();
  expect(decks.get("custom:deck-1")).toBe(mine);
  expect(decks.get("starter:core-spider-man-justice")?.source.kind).toBe("precon");
  expect(decks.has("custom:deleted")).toBe(false);
});

test("with storage unreadable the precons are still offered", async () => {
  h.list.mockRejectedValue(new Error("blocked"));
  const decks = await readStatsDecks();
  expect(decks.has("starter:core-spider-man-justice")).toBe(true);
});

test("the Showcase comes back to the Decks tab, and to where Statistics was opened from", () => {
  expect(showcaseFromStats(mine, "custom:deck-1", { from: SCENES.title, tab: "overview" })).toEqual({
    deck: mine,
    showcase: true,
    returnTo: {
      scene: SCENES.playerStats,
      data: { from: SCENES.title, tab: "decks", focusKey: "showcase:custom:deck-1" },
    },
  });
});
