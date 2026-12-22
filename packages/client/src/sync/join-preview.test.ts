import { describe, expect, test } from "vitest";
import { countDeviceSaves, hasDeviceSaves, isSyncedKey, joinPreviewOf, keysToReplace } from "./join-preview.js";

const game = (id: string, status: string) => [
  { key: `game:${id}:meta`, value: { id, status } },
  { key: `game:${id}:baseline`, value: { gameId: id } },
  { key: `game:${id}:log:0`, value: { commands: [] } },
  { key: `game:${id}:log:1`, value: { commands: [] } },
];

describe("countDeviceSaves", () => {
  test("counts each game once by its meta, finished apart from in progress", () => {
    const counts = countDeviceSaves([
      ...game("a", "active"),
      ...game("b", "won"),
      ...game("c", "lost"),
      ...game("d", "tie"),
      ...game("e", "abandoned"),
      ...game("f", "incompatible"),
    ]);
    expect(counts).toEqual({
      games: 6,
      finishedGames: 4,
      gamesInProgress: 2,
      campaigns: 0,
      decks: 0,
      keptProgress: 0,
      other: 0,
    });
  });

  test("counts campaigns, decks and other records; skips per-device settings", () => {
    const counts = countDeviceSaves([
      { key: "db:mc-campaigns:campaigns:c1", value: {} },
      { key: "db:mc-decks:decks:d1", value: {} },
      { key: "db:mc-decks:decks:d2", value: {} },
      { key: "db:mc-future:things:x", value: {} },
      { key: "ls:mc-unlocks", value: "[]" },
      { key: "ls:mc-settings", value: "{}" },
      { key: "ls:mc-break-time-start", value: "1" },
    ]);
    expect(counts).toEqual({
      games: 0,
      finishedGames: 0,
      gamesInProgress: 0,
      campaigns: 1,
      decks: 2,
      keptProgress: 0,
      other: 2,
    });
  });

  test("an empty device has no saves; settings alone don't ask, a deck does", () => {
    expect(hasDeviceSaves(countDeviceSaves([]))).toBe(false);
    expect(hasDeviceSaves(countDeviceSaves([{ key: "ls:mc-settings", value: "{}" }]))).toBe(false);
    expect(hasDeviceSaves(countDeviceSaves([{ key: "ls:mc-guide", value: "{}" }]))).toBe(false);
    expect(hasDeviceSaves(countDeviceSaves([{ key: "db:mc-decks:decks:d1", value: {} }]))).toBe(true);
  });

  test("kept progress of removed games counts, and asks, with no games, campaigns or decks left (Codex P2)", () => {
    const counts = countDeviceSaves([
      { key: "ls:mc-retained-progress:g1", value: '{"id":"g1"}' },
      { key: "ls:mc-retained-progress:g2", value: '{"id":"g2"}' },
      { key: "ls:mc-unlocks", value: "{}" },
    ]);
    expect(counts).toEqual({
      games: 0,
      finishedGames: 0,
      gamesInProgress: 0,
      campaigns: 0,
      decks: 0,
      keptProgress: 2,
      other: 1,
    });
    expect(hasDeviceSaves(counts)).toBe(true);
  });
});

test("isSyncedKey leaves out only the per-device localStorage entries", () => {
  expect(isSyncedKey("ls:mc-settings")).toBe(false);
  expect(isSyncedKey("ls:mc-unlocks")).toBe(true);
  expect(isSyncedKey("game:g:meta")).toBe(true);
});

test("joinPreviewOf pairs the device's counts with the space's bytes", () => {
  expect(joinPreviewOf(game("a", "won"), { bytes: 2048 })).toEqual({
    device: { games: 1, finishedGames: 1, gamesInProgress: 0, campaigns: 0, decks: 0, keptProgress: 0, other: 0 },
    spaceBytes: 2048,
  });
});

describe("keysToReplace", () => {
  const rows = [
    ...game("open", "active"),
    ...game("done", "won"),
    { key: "db:mc-campaigns:campaigns:campaign-1-abc", value: { id: "campaign-1-abc", campaignId: "trors" } },
    { key: "db:mc-campaigns:campaigns:campaign-2-def", value: { id: "campaign-2-def", campaignId: "gmw" } },
    { key: "db:mc-campaigns:campaigns:campaign-3-ghi", value: { id: "campaign-3-ghi", campaignId: "trors" } },
    { key: "db:mc-decks:decks:d1", value: {} },
    { key: "db:mc-decks:decks:d2", value: {} },
    { key: "ls:mc-unlocks", value: "[]" },
    { key: "ls:mc-settings", value: "{}" },
  ];

  test("with no game open, every synced record goes", () => {
    expect(keysToReplace(rows, null)).toEqual(rows.map((r) => r.key).filter((key) => key !== "ls:mc-settings"));
  });

  test("spares the open game, every run of its campaign box and its seats' decks", () => {
    // SaveMeta.campaignId is the box id; runs are keyed by their own id and carry the box id in their value.
    const meta = { id: "open", status: "active", campaignId: "trors", config: { players: [{ deckId: "d1" }, {}] } };
    const withMeta = rows.map((r) => (r.key === "game:open:meta" ? { ...r, value: meta } : r));
    expect(keysToReplace(withMeta, "open")).toEqual([
      ...game("done", "won").map((r) => r.key),
      "db:mc-campaigns:campaigns:campaign-2-def",
      "db:mc-decks:decks:d2",
      "ls:mc-unlocks",
    ]);
  });

  test("a campaign row keyed by the box id but of another box is not spared", () => {
    const meta = { id: "open", status: "active", campaignId: "trors", config: {} };
    const withMeta = [
      ...rows.map((r) => (r.key === "game:open:meta" ? { ...r, value: meta } : r)),
      { key: "db:mc-campaigns:campaigns:trors", value: { id: "trors", campaignId: "gmw" } },
    ];
    expect(keysToReplace(withMeta, "open")).toContain("db:mc-campaigns:campaigns:trors");
  });

  test("an open game without a campaign or saved decks spares only itself", () => {
    expect(keysToReplace(rows, "open")).toEqual([
      ...game("done", "won").map((r) => r.key),
      "db:mc-campaigns:campaigns:campaign-1-abc",
      "db:mc-campaigns:campaigns:campaign-2-def",
      "db:mc-campaigns:campaigns:campaign-3-ghi",
      "db:mc-decks:decks:d1",
      "db:mc-decks:decks:d2",
      "ls:mc-unlocks",
    ]);
  });

  test("settings stay, and of the mods list only what is installed here", () => {
    const listed = ["ls:mc-setting:darkMode", "ls:mc-installed-mod:here", "ls:mc-installed-mod:elsewhere"];
    const records = listed.map((key) => ({ key, value: "true" }));
    expect(keysToReplace(records, null, new Set(["here"]))).toEqual(["ls:mc-installed-mod:elsewhere"]);
  });
});
