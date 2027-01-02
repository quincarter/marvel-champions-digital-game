import { lineageOfCopy } from "../../view/deck-lineage.js";
import { afterEach, expect, test, vi } from "vitest";
import type { Deck } from "@mc/content";
import type { PlayerStats } from "../../view/player-stats-model.js";
import { preconDecks } from "../../view/deck-list-model.js";
import { SCENES } from "../keys.js";

const h = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} }, GameObjects: {} } }));
vi.mock("../../session.js", () => ({ deckStorage: () => ({ list: h.list }) }));

const { deckDisplayName } = await import("../../view/deck-names.js");
const { readStatsDecks, showcaseFromStats, withCurrentNames } = await import("./deck-showcase.js");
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
  // And no row can be told to have lost its deck (#1827).
  expect(decks.saved).toBeUndefined();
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

test("a renamed deck goes by its name now, whatever its newest game recorded; a deleted one by the recorded name", async () => {
  h.list.mockResolvedValue([{ ...mine, name: "Arrow" }]);
  const views = [
    { id: "custom:deck-1", name: "Quiver" },
    { id: "custom:deleted", name: "Long gone" },
    { id: "starter:core-spider-man-justice", name: "Spider-Man (Justicia)" },
  ];
  const { decks } = withCurrentNames({ decks: views } as unknown as PlayerStats, await readStatsDecks());
  const precon = (await readStatsDecks()).get("starter:core-spider-man-justice")!;
  expect(decks.map((deck) => deck.name)).toEqual(["Arrow", "Long gone", deckDisplayName(precon, "en")]);
});

test("a row made of moved games shows the saved deck's aspect, not the one they were played with", async () => {
  h.list.mockResolvedValue([{ ...mine, aspects: ["aggression"] }]);
  const view = {
    id: "custom:deck-1",
    name: "Quiver",
    heroName: "Spider-Man",
    aspects: ["justice"],
    detail: "Spider-Man · Justicia · 2 partidas",
    tally: "2 partidas",
    movedOnly: true,
  };
  const decks = await readStatsDecks();
  const [moved] = withCurrentNames({ decks: [view] } as unknown as PlayerStats, decks, "es").decks;
  expect([moved!.aspects, moved!.detail]).toEqual([["aggression"], "Spider-Man · Agresividad · 2 partidas"]);
  const own = withCurrentNames({ decks: [{ ...view, movedOnly: false }] } as unknown as PlayerStats, decks, "es");
  expect(own.decks[0]!.detail).toBe(view.detail);
});

test("a copy's row says how many of its games are from the deck it came from (#1827)", async () => {
  const copy = { ...mine, id: "copy", lineage: lineageOfCopy({ ...mine, name: "Old name" }, 5) } as unknown as Deck;
  h.list.mockResolvedValue([{ ...mine, name: "Quiver" }, copy]);
  const view = { id: "custom:copy", name: "x", detail: "3 games", carried: { games: 2, wins: 1 }, movedOnly: false };
  const decks = await readStatsDecks();
  const [row] = withCurrentNames({ decks: [view] } as unknown as PlayerStats, decks).decks;
  expect(row!.detail).toBe("3 games · includes 2 games from Quiver");
  h.list.mockResolvedValue([copy]);
  const [orphan] = withCurrentNames({ decks: [view] } as unknown as PlayerStats, await readStatsDecks()).decks;
  expect(orphan!.detail).toBe("3 games · includes 2 games from Old name");
  const third = { ...copy, lineage: lineageOfCopy({ ...copy, id: "second" as never, name: "Second" }, 9) } as Deck;
  h.list.mockResolvedValue([mine, third]);
  const [several] = withCurrentNames({ decks: [view] } as unknown as PlayerStats, await readStatsDecks()).decks;
  expect(several!.detail).toBe("3 games · includes 2 games from earlier decks");
});

test("a precon no game has used, holding only moved games, goes by its own name in the screen's language", async () => {
  h.list.mockResolvedValue([]);
  const decks = await readStatsDecks();
  const precon = decks.get("starter:core-spider-man-justice")!;
  const view = {
    id: "starter:core-spider-man-justice",
    name: "Spider-Man (precon)",
    heroName: "Spider-Man",
    detail: "",
    tally: "",
    movedOnly: false,
  };
  const [named] = withCurrentNames({ decks: [view] } as unknown as PlayerStats, decks, "es").decks;
  expect(named!.name).toBe(deckDisplayName(precon, "es"));
  expect(named!.name).not.toContain("precon");
});

test("says the packs are still loading at startup, and not after", async () => {
  const { setStartupPacksLoad } = await import("../../packs/startup-packs.js");
  h.list.mockResolvedValue([]);
  let loaded = (): void => {};
  setStartupPacksLoad(new Promise<void>((resolve) => (loaded = resolve)));
  const early = await readStatsDecks();
  expect(early.packsPending).toBeDefined();
  loaded();
  await early.packsPending;
  expect((await readStatsDecks()).packsPending).toBeUndefined();
});
