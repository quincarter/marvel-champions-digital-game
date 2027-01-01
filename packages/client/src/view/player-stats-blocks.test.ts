import { describe, expect, test } from "vitest";
import type { OverviewTile, PlayerStats } from "./player-stats-model.js";
import { STATS_POOL } from "./player-stats-model.js";
import { dashboardBlocksOf } from "./player-stats-blocks.js";
import { heroAt, statsTabsOf } from "./player-stats-tabs.js";

const small = (id: string): OverviewTile => ({ kind: "small", id, label: id, value: "1", detail: "" });
const record: OverviewTile = { kind: "record", id: "record", record: "1–0", rate: "", fraction: 1, detail: "" };

const STATS: PlayerStats = {
  header: { record: "1–0", rate: "", played: "", streak: "", fraction: 1 },
  sections: [
    { id: "overview", title: "Overview", count: "", rows: [] },
    { id: "heroes", title: "Heroes", count: "", rows: [{ kind: "stat", id: "h", label: "A", value: "1", detail: "" }] },
  ],
  overview: { tiles: [record, small("a"), small("b")], note: "older" },
  heroCards: [
    { identityCardId: "x", name: "X", games: "1", aspects: [], groups: [], note: null },
    { identityCardId: "y", name: "Y", games: "1", aspects: [], groups: [], note: null },
  ],
  allCards: {
    identityCardId: "",
    name: "Every hero",
    games: "2",
    aspects: [],
    groups: [{ id: "all:played", title: "Most played", limit: 8, cards: [{ cardId: "c", value: "2×", detail: "" }] }],
    note: null,
  },
  aspects: [{ aspect: "justice", label: "Justice", games: 2, wins: 1 }],
  recordGames: {},
  decks: [],
  matchups: null,
  filter: {},
  filterOptions: { heroes: [], villains: [], difficulties: [] },
};

describe("statsTabsOf", () => {
  test("Overview always; a tab per section the stats have, then Cards by hero", () => {
    expect(statsTabsOf(STATS).map((t) => t.id)).toEqual(["overview", "heroes", "all-cards", "cards"]);
  });
});

describe("dashboardBlocksOf", () => {
  test("Overview is its tiles and the older-games note", () => {
    const rows = dashboardBlocksOf(STATS, "overview", 0);
    expect(rows.map((r) => r.kind)).toEqual(["tiles", "note"]);
    expect(rows.at(-1)).toMatchObject({ kind: "note", text: "older" });
  });

  test("Cards is a heading and a strip of pictures per group", () => {
    expect(dashboardBlocksOf(STATS, "all-cards", 0).map((r) => r.kind)).toEqual(["heading", "cards"]);
  });

  test("a list tab is its section's rows", () => {
    expect(dashboardBlocksOf(STATS, "heroes", 0).map((r) => r.id)).toEqual(["h"]);
  });

  test("the hero index wraps both ways", () => {
    expect(heroAt(STATS, 2)?.identityCardId).toBe("x");
    expect(heroAt(STATS, -1)?.identityCardId).toBe("y");
  });
});

describe("the merged list tabs", () => {
  const withSections = (ids: string[]): PlayerStats => ({
    ...STATS,
    sections: ids.map((id) => ({
      id,
      title: id,
      count: "",
      rows: [{ kind: "stat" as const, id: `${id}:row`, label: id, value: "1", detail: "" }],
    })),
  });

  test("Encounter holds modular sets and side schemes, Records holds records and devices, each headed", () => {
    const stats = withSections(["overview", "encounter", "side-schemes", "records", "devices"]);
    expect(statsTabsOf(stats).map((t) => t.id)).toEqual(["overview", "encounter", "records", "all-cards", "cards"]);
    expect(dashboardBlocksOf(stats, "encounter", 0).map((r) => r.id)).toEqual([
      "encounter:head",
      "encounter:row",
      "side-schemes:head",
      "side-schemes:row",
    ]);
  });

  test("Aspects opens with the donut", () => {
    const rows = dashboardBlocksOf(withSections(["overview", "aspects"]), "aspects", 0);
    expect(rows.map((r) => r.kind)).toEqual(["donut", "stat"]);
  });
});

describe("Hide hero cards", () => {
  test("Cards leaves a hero's own cards out, and a group left empty loses its heading", () => {
    const stats: PlayerStats = {
      ...STATS,
      allCards: {
        ...STATS.allCards!,
        groups: [
          {
            id: "all:played",
            title: "Most played",
            limit: 8,
            cards: [{ cardId: "webs", value: "2×", detail: "", signature: true }],
          },
          {
            id: "all:activated",
            title: "Most activated",
            limit: 8,
            cards: [
              { cardId: "webs", value: "3×", detail: "", signature: true },
              { cardId: "tac", value: "1×", detail: "" },
            ],
          },
        ],
      },
    };
    const ids = (hide: boolean) => dashboardBlocksOf(stats, "all-cards", 0, hide).map((r) => r.id);
    expect(ids(false)).toEqual([
      "all:played:head",
      "all:played:strip:0",
      "all:activated:head",
      "all:activated:strip:0",
    ]);
    expect(ids(true)).toEqual(["all:activated:head", "all:activated:strip:0"]);
  });

  test("a hidden hero card is replaced by the next one, so the strip keeps its length (#1135)", () => {
    const card = (cardId: string, signature = false) => ({
      cardId,
      value: "1×",
      detail: "",
      ...(signature ? { signature: true as const } : {}),
    });
    const stats: PlayerStats = {
      ...STATS,
      allCards: {
        ...STATS.allCards!,
        groups: [
          {
            id: "all:played",
            title: "Most played",
            limit: 3,
            cards: [card("s1", true), card("a"), card("s2", true), card("b"), card("c"), card("d")],
          },
        ],
      },
    };
    const strip = (hide: boolean) =>
      dashboardBlocksOf(stats, "all-cards", 0, hide).find((b) => b.kind === "cards") as Extract<
        ReturnType<typeof dashboardBlocksOf>[number],
        { kind: "cards" }
      >;
    expect(strip(false).cards.map((c) => c.cardId)).toEqual(["s1", "a", "s2"]);
    expect(strip(true).cards.map((c) => c.cardId)).toEqual(["a", "b", "c"]);
    // "Show more" holds the whole list under the same hide setting, and is absent when nothing is cut off.
    expect(strip(true).more?.cards.map((c) => c.cardId)).toEqual(["a", "b", "c", "d"]);
    expect(strip(true).more?.title).toBe("Most played");
    const roomy: PlayerStats = {
      ...stats,
      allCards: { ...stats.allCards!, groups: [{ ...stats.allCards!.groups[0]!, limit: 8 }] },
    };
    const roomyStrip = dashboardBlocksOf(roomy, "all-cards", 0, true).find((b) => b.kind === "cards");
    expect(roomyStrip && "more" in roomyStrip ? roomyStrip.more : "x").toBeNull();
  });

  test("Show more holds at most the pool, and says whether the list was cut", () => {
    const cards = (n: number) => Array.from({ length: n }, (_, i) => ({ cardId: `c${i}`, value: "1×", detail: "" }));
    const more = (n: number) => {
      const stats: PlayerStats = {
        ...STATS,
        allCards: {
          ...STATS.allCards!,
          groups: [{ id: "all:played", title: "Most played", limit: 8, cards: cards(n) }],
        },
      };
      const strip = dashboardBlocksOf(stats, "all-cards", 0).find((b) => b.kind === "cards");
      return strip && "more" in strip ? strip.more : undefined;
    };
    expect(more(405)?.cards).toHaveLength(STATS_POOL);
    expect(more(405)?.cut).toBe(true);
    expect(more(STATS_POOL)?.cut).toBe(false);
    expect(more(8)).toBeNull();
  });
});

describe("a card list with an empty state (#1424)", () => {
  test("keeps its heading and says what it is waiting for; a list without one is still left out", () => {
    const stats: PlayerStats = {
      ...STATS,
      allCards: {
        ...STATS.allCards!,
        groups: [
          { id: "all:played", title: "Most played", limit: 8, cards: [] },
          { id: "all:saved", title: "Cheapest plays", limit: 8, cards: [], empty: "Nothing saved yet." },
          {
            id: "all:drawn",
            title: "Drawn most",
            limit: 8,
            cards: [{ cardId: "webs", value: "2×", detail: "", signature: true }],
            empty: "No cards drawn yet.",
          },
        ],
      },
    };
    expect(dashboardBlocksOf(stats, "all-cards", 0)).toEqual([
      { kind: "heading", id: "all:saved:head", title: "Cheapest plays" },
      { kind: "note", id: "all:saved:empty", text: "Nothing saved yet." },
      { kind: "heading", id: "all:drawn:head", title: "Drawn most" },
      expect.objectContaining({ kind: "cards", id: "all:drawn:strip:0" }),
    ]);
    // Hiding the hero's own cards leaves nothing to show: it says so, not that no card was drawn.
    // A list that really is empty keeps its own note.
    expect(dashboardBlocksOf(stats, "all-cards", 0, true)).toEqual([
      { kind: "heading", id: "all:saved:head", title: "Cheapest plays" },
      { kind: "note", id: "all:saved:empty", text: "Nothing saved yet." },
      { kind: "heading", id: "all:drawn:head", title: "Drawn most" },
      { kind: "note", id: "all:drawn:hidden", text: "Only hero cards here, and they are hidden." },
    ]);
  });

  test("a list from only some of the games says so under its heading, with cards or without", () => {
    const list = { limit: 8, empty: "None yet.", coverage: "From 1 of 2 games." };
    const stats: PlayerStats = {
      ...STATS,
      allCards: {
        ...STATS.allCards!,
        groups: [
          { ...list, id: "all:drawn", title: "Drawn most", cards: [{ cardId: "webs", value: "2×", detail: "" }] },
          { ...list, id: "all:saved", title: "Cheapest plays", cards: [] },
        ],
      },
    };
    expect(dashboardBlocksOf(stats, "all-cards", 0).map((block) => block.id)).toEqual([
      "all:drawn:head",
      "all:drawn:coverage",
      "all:drawn:strip:0",
      "all:saved:head",
      "all:saved:coverage",
      "all:saved:empty",
    ]);
  });
});
