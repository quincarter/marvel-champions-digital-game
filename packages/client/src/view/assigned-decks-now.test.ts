import { expect, test, vi } from "vitest";
import { assignedDecksNow } from "./assigned-decks-now.js";

const h = vi.hoisted(() => ({ precons: [{ id: "pack-precon" }] }));
vi.mock("../session.js", () => ({ deckStorage: () => ({ list: async () => [] }) }));
vi.mock("../content/pool.js", () => ({ currentStarterDecks: () => h.precons }));
vi.mock("../platform/deck-assignments.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../platform/deck-assignments.js")>()),
  readDeckAssignments: () => ({ "loose:a:": { to: "starter:pack-precon", at: 1 } }),
}));

test("games moved to a pack's precon are loose again once the pack is removed (#1827)", async () => {
  await expect(assignedDecksNow()).resolves.toEqual({ "loose:a:": "starter:pack-precon" });
  h.precons = [];
  await expect(assignedDecksNow()).resolves.toEqual({});
});
