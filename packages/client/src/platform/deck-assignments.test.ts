import { describe, expect, test } from "vitest";
import { mergerFor } from "../sync/sync-merge.js";
import {
  assignDeckGames,
  DECK_ASSIGNMENTS_KEY,
  readDeckAssignments,
  resolveDeckAssignments,
  unassignDeckGames,
} from "./deck-assignments.js";

const store = (initial: string | null = null) => {
  let text = initial;
  return { getItem: () => text, setItem: (_key: string, value: string) => void (text = value), text: () => text };
};
const live =
  (...keys: string[]) =>
  (key: string) =>
    keys.includes(key);

describe("deck assignments (#1827)", () => {
  test("survive a reload, and an undo is kept", () => {
    const saved = store();
    assignDeckGames("loose:a:justice", "custom:d1", 5, saved);
    expect(resolveDeckAssignments(readDeckAssignments(saved), live("custom:d1"))).toEqual({
      "loose:a:justice": "custom:d1",
    });
    unassignDeckGames("loose:a:justice", 6, saved);
    expect(readDeckAssignments(saved)).toEqual({ "loose:a:justice": { to: null, at: 6 } });
    expect(resolveDeckAssignments(readDeckAssignments(saved), live("custom:d1"))).toEqual({});
  });

  test("a removed deck leaves the games loose, and a chain falls back to the last deck still there", () => {
    const saved = store();
    assignDeckGames("loose:a:justice", "custom:d1", 1, saved);
    expect(resolveDeckAssignments(readDeckAssignments(saved), live())).toEqual({});
    assignDeckGames("custom:d1", "custom:d2", 2, saved);
    const stored = readDeckAssignments(saved);
    expect(resolveDeckAssignments(stored, live("custom:d1", "custom:d2"))["loose:a:justice"]).toBe("custom:d2");
    expect(resolveDeckAssignments(stored, live("custom:d1"))).toEqual({ "loose:a:justice": "custom:d1" });
    // A loop (two devices' choices merged) ends.
    assignDeckGames("custom:d2", "custom:d1", 3, saved);
    expect(resolveDeckAssignments(readDeckAssignments(saved), live())).toEqual({});
  });

  test("sync keeps both devices' choices, and the later one for a key, so an undo holds", () => {
    const here = store();
    const there = store();
    assignDeckGames("loose:a:justice", "custom:d1", 10, here);
    assignDeckGames("loose:a:justice", "custom:d1", 10, there);
    unassignDeckGames("loose:a:justice", 20, there);
    assignDeckGames("loose:b:", "custom:d2", 5, here);
    const merge = mergerFor(`ls:${DECK_ASSIGNMENTS_KEY}`)!;
    for (const merged of [merge(here.text(), there.text()), merge(there.text(), here.text())])
      expect(readDeckAssignments(store(merged))).toEqual({
        "loose:a:justice": { to: null, at: 20 },
        "loose:b:": { to: "custom:d2", at: 5 },
      });
  });

  test("a choice made here wins over one from a device whose clock ran ahead, and a full store says so", () => {
    const saved = store();
    assignDeckGames("k", "custom:d1", 1_000_000, saved);
    unassignDeckGames("k", 5, saved);
    expect(readDeckAssignments(saved)["k"]).toEqual({ to: null, at: 1_000_001 });
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(assignDeckGames("k", "custom:d1", 1, full)).toBe(false);
  });

  test("nonsense reads as nothing", () => {
    for (const text of ["", "[1]", "{", JSON.stringify({ decks: { k: { to: 3, at: 1 } } })])
      expect(readDeckAssignments(store(text))).toEqual({});
  });
});
