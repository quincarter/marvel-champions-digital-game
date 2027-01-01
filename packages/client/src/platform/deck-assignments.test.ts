import { describe, expect, test } from "vitest";
import { mergerFor } from "../sync/sync-merge.js";
import {
  assignDeckGames,
  DECK_ASSIGNMENTS_KEY,
  keysMovedBy,
  readDeckAssignments,
  mergeDeckAssignments,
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
    expect(resolveDeckAssignments(stored, live("custom:d2"))["loose:a:justice"]).toBe("custom:d2");
    expect(resolveDeckAssignments(stored, live("custom:d1"))).toEqual({ "loose:a:justice": "custom:d1" });
    // A loop (two devices' choices merged) ends.
    assignDeckGames("custom:d2", "custom:d1", 3, saved);
    expect(resolveDeckAssignments(readDeckAssignments(saved), live())).toEqual({});
  });

  test("a deck that is back keeps its own games, and the ones moved to it before it went", () => {
    const saved = store();
    assignDeckGames("loose:a:justice", "custom:d1", 1, saved);
    assignDeckGames("custom:d1", "custom:d2", 2, saved);
    expect(resolveDeckAssignments(readDeckAssignments(saved), live("custom:d1", "custom:d2"))).toEqual({
      "loose:a:justice": "custom:d1",
    });
    // Two devices' choices point at each other: with both decks there, neither takes the other's games.
    assignDeckGames("custom:d2", "custom:d1", 3, saved);
    expect(resolveDeckAssignments(readDeckAssignments(saved), live("custom:d1", "custom:d2"))).toEqual({
      "loose:a:justice": "custom:d1",
    });
  });

  test("a newer build's value is not rewritten here, and a merge keeps everything in it", () => {
    const newer = JSON.stringify({
      version: 2,
      extra: "kept",
      decks: { "loose:a:justice": { to: "custom:d1", at: 10, note: "kept too" } },
    });
    const saved = store(newer);
    expect(assignDeckGames("loose:b:", "custom:d2", 20, saved)).toBe(false);
    expect(unassignDeckGames("loose:a:justice", 20, saved)).toBe(false);
    expect(saved.text()).toBe(newer);
    const old = store();
    assignDeckGames("loose:b:", "custom:d2", 5, old);
    const merge = mergerFor(`ls:${DECK_ASSIGNMENTS_KEY}`)!;
    for (const merged of [merge(old.text(), newer), merge(newer, old.text())])
      expect(JSON.parse(merged)).toEqual({
        version: 2,
        extra: "kept",
        decks: {
          "loose:a:justice": { to: "custom:d1", at: 10, note: "kept too" },
          "loose:b:": { to: "custom:d2", at: 5 },
        },
      });
  });

  test("a precon can take old games, through a chain and back out again", () => {
    const saved = store();
    assignDeckGames("loose:a:justice", "custom:gone", 1, saved);
    assignDeckGames("custom:gone", "starter:a-justice", 2, saved);
    const stored = readDeckAssignments(saved);
    const precon = live("starter:a-justice");
    // The precon's pack removed: the games are loose again, and come back with it.
    expect(resolveDeckAssignments(stored, live())).toEqual({});
    expect(resolveDeckAssignments(stored, precon)).toEqual({
      "loose:a:justice": "starter:a-justice",
      "custom:gone": "starter:a-justice",
    });
    expect(keysMovedBy(stored, precon, "custom:gone", null)).toEqual(["custom:gone", "loose:a:justice"]);
    unassignDeckGames("custom:gone", 3, saved);
    expect(resolveDeckAssignments(readDeckAssignments(saved), precon)).toEqual({});
    // A live precon keeps its own games, whatever was chosen while its pack was gone or not yet loaded.
    assignDeckGames("starter:a-justice", "custom:d2", 4, saved);
    const moved = readDeckAssignments(saved);
    expect(resolveDeckAssignments(moved, live("starter:a-justice", "custom:d2"))["starter:a-justice"]).toBeUndefined();
    expect(resolveDeckAssignments(moved, live("custom:d2"))["starter:a-justice"]).toBe("custom:d2");
  });

  test("on a tie the newer build's entry wins, with every field it holds, from either side", () => {
    const old = JSON.stringify({ version: 1, decks: { "loose:a:": { to: "custom:z", at: 10 } } });
    const newer = JSON.stringify({ version: 2, decks: { "loose:a:": { to: "custom:a", at: 10, note: "kept" } } });
    for (const merged of [mergeDeckAssignments(old, newer), mergeDeckAssignments(newer, old)])
      expect(JSON.parse(merged).decks["loose:a:"]).toEqual({ to: "custom:a", at: 10, note: "kept" });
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
