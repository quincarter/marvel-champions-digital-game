import { expect, test, vi } from "vitest";
import type { SaveMeta } from "../engine/game-storage.js";
import { assignedDeckNamesNow, assignedDecksNow } from "./assigned-decks-now.js";

const h = vi.hoisted(() => ({ precons: [{ id: "pack-precon" }], saved: [] as unknown[], stored: {} as object }));
vi.mock("../session.js", () => ({ deckStorage: () => ({ list: async () => h.saved }) }));
// Without the real card pool, which is slow to load.
vi.mock("../content/pool.js", () => ({ currentStarterDecks: () => h.precons, CARDS_BY_ID: new Map() }));
vi.mock("../platform/deck-assignments.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../platform/deck-assignments.js")>()),
  readDeckAssignments: () => h.stored,
}));

h.stored = { "loose:a:": { to: "starter:pack-precon", at: 1 } };

test("games moved to a pack's precon are loose again once the pack is removed (#1827)", async () => {
  await expect(assignedDecksNow()).resolves.toEqual({ "loose:a:": "starter:pack-precon" });
  h.precons = [];
  await expect(assignedDecksNow()).resolves.toEqual({});
});

test("a saved deck with no name goes by its hero and aspect in Past games", async () => {
  h.precons = [{ id: "pack-precon" }];
  h.saved = [{ id: "d1", name: "", identityCardId: "gone-hero", aspects: ["justice"] }];
  h.stored = { "loose:a:": { to: "custom:d1", at: 1 } };
  const names = await assignedDeckNamesNow();
  const save = { config: { players: [{ identityCardId: "a", deck: [], aspects: [] }] } } as unknown as SaveMeta;
  expect(names!(save, 0, () => false)).toEqual({ name: "gone-hero · Justice", deckId: "d1" });
});
