import { describe, expect, test } from "vitest";
import { blockOf, type StatsBlockDeps } from "./player-stats-block-model.js";
import { STATS_POOL } from "./player-stats-model.js";
import type { DashBlock } from "./player-stats-blocks.js";

const deps: StatsBlockDeps = {
  hasCard: () => false,
  cardPicture: () => null,
  heroPicture: () => null,
  villainPicture: () => null,
  linkGames: false,
};

describe("blockOf: the bars' accessible names", () => {
  test("a split tile names its whole bar from its label and parts", () => {
    const block = blockOf(
      {
        kind: "tiles",
        id: "t",
        tiles: [
          {
            kind: "split",
            id: "lose",
            label: "How you lose",
            parts: [
              { label: "Scheme", count: 3, tone: "caution" },
              { label: "Wiped", count: 1, tone: "ink" },
            ],
            detail: "",
          },
        ],
      } as DashBlock,
      deps,
    );
    const tile = block.kind === "tiles" ? block.tiles[0]! : null;
    expect(tile && tile.kind === "split" ? tile.summary : "").toBe("How you lose: Scheme 3, Wiped 1");
  });

  test("a stat row's loss bar is named by its causes, and a row without one says nothing", () => {
    const row = (losses?: readonly { cause: "scheme" | "villain"; label: string; count: number }[]) =>
      blockOf(
        { kind: "stat", id: "r", row: { id: "r", label: "Klaw", value: "2", detail: "", losses } } as DashBlock,
        deps,
      );
    const named = row([
      { cause: "scheme", label: "Scheme", count: 2 },
      { cause: "villain", label: "Villain", count: 1 },
    ]);
    const plain = row();
    expect(named.kind === "stat" ? named.row.lossSummary : null).toBe("Losses by cause: Scheme 2, Villain 1");
    expect(plain.kind === "stat" ? plain.row.lossSummary : null).toBe("");
  });
});

describe("blockOf: a strip's Show more histogram", () => {
  const card = (cardId: string, value: string) => ({ cardId, value, detail: "" });

  test("each card of the whole list is a bar as long as its figure over the largest", () => {
    const all = [card("a", "8×"), card("b", "4×"), card("c", "never"), card("d", "2×")];
    const block = blockOf(
      { kind: "cards", id: "s", cards: all.slice(0, 2), more: { title: "Most played", cards: all, cut: false } },
      { ...deps, cardName: (id) => id.toUpperCase() },
      "s",
    );
    if (block.kind !== "cards") throw new Error("not a strip");
    expect(block.cards.map((c) => c.cardId)).toEqual(["a", "b"]);
    expect(block.more?.entries.map((e) => [e.label, e.value, e.ratio])).toEqual([
      ["A", "8×", 1],
      ["B", "4×", 0.5],
      ["C", "never", 0],
      ["D", "2×", 0.25],
    ]);
    expect(block.more?.button).toBe("Show more (4)");
  });

  test("only the open strip's list is built; a closed one carries just its button", () => {
    const all = [card("a", "8×"), card("b", "4×")];
    const block = blockOf(
      { kind: "cards", id: "s", cards: all, more: { title: "t", cards: all, cut: false } },
      deps,
      "other",
    );
    expect(block.kind === "cards" ? [block.more?.button, block.more?.entries] : []).toEqual(["Show more (2)", []]);
  });

  test("a list the model cut says Top N, one that merely has that many does not", () => {
    const all = Array.from({ length: STATS_POOL }, (_, i) => card(`c${i}`, "1×"));
    const block = blockOf({ kind: "cards", id: "s", cards: [], more: { title: "t", cards: all, cut: true } }, deps);
    expect(block.kind === "cards" ? block.more?.button : "").toBe(`Show more (top ${STATS_POOL})`);
    const exact = blockOf({ kind: "cards", id: "s", cards: [], more: { title: "t", cards: all, cut: false } }, deps);
    expect(exact.kind === "cards" ? exact.more?.button : "").toBe(`Show more (${STATS_POOL})`);
  });

  test("a strip showing everything has no popup", () => {
    const block = blockOf({ kind: "cards", id: "s", cards: [card("a", "1×")], more: null }, deps);
    expect(block.kind === "cards" ? block.more : "x").toBeNull();
  });

  test("reads a percentage by its number and 'X of Y' as the share X over Y", () => {
    const run = (values: string[]) =>
      blockOf(
        {
          kind: "cards",
          id: "s",
          cards: [],
          more: { title: "t", cards: values.map((v, i) => card(`c${i}`, v)), cut: false },
        },
        deps,
        "s",
      );
    const ratios = (b: ReturnType<typeof run>) => (b.kind === "cards" ? b.more?.entries.map((e) => e.ratio) : []);
    expect(ratios(run(["50%", "25%"]))).toEqual([1, 0.5]);
    // A rarely played list: 1 of 4 is a quarter and 1 of 2 is a half, whatever the first number says.
    expect(ratios(run(["1 of 2", "1 of 4", "never"]))).toEqual([1, 0.5, 0]);
  });
});

describe("blockOf: a strip naming both faces of one identity (#1424)", () => {
  test("each face is a stop of its own, with its own picture and name, in the strip and in its popup", () => {
    const cards = [
      { cardId: "01001a", value: "6", detail: "" },
      { cardId: "01001a", face: { kind: "alterEgo" as const }, value: "3", detail: "" },
    ];
    const asked: unknown[] = [];
    const block = blockOf(
      { kind: "cards", id: "s", cards, more: { title: "T", cards, cut: false } },
      {
        ...deps,
        cardPicture: (id, face) => (asked.push([id, face?.kind]), null),
        cardName: (_id, face) => (face ? "Peter Parker" : "Spider-Man"),
      },
      "s",
    );
    if (block.kind !== "cards") throw new Error("not a strip");
    expect(block.cards.map((card) => [card.key, card.cardId, card.face])).toEqual([
      ["card:s:01001a", "01001a", undefined],
      ["card:s:01001a#alterEgo", "01001a", { kind: "alterEgo" }],
    ]);
    expect(block.more!.entries.map((entry) => [entry.key, entry.label])).toEqual([
      ["more:s:01001a", "Spider-Man"],
      ["more:s:01001a#alterEgo", "Peter Parker"],
    ]);
    expect(asked).toContainEqual(["01001a", "alterEgo"]);
  });
});

describe("blockOf: a deck's buttons", () => {
  const block = {
    kind: "stat",
    id: "deck:custom:d1",
    deckKey: "custom:d1",
    row: { kind: "stat", id: "deck:custom:d1", label: "Tempo", value: "1–0", detail: "" },
  } as DashBlock;
  const actionsOf = (over: Partial<StatsBlockDeps>) => {
    const shown = blockOf(block, { ...deps, ...over });
    return shown.kind === "stat" ? shown.actions : undefined;
  };

  test("are the ones the screen gives for that deck, and none without", () => {
    const action = {
      stop: "assign:custom:d1",
      label: "These games belong to a deck",
      accessibleLabel: "Tempo",
      detail: { type: "assign", deckKey: "custom:d1" },
    } as const;
    expect(actionsOf({ deckActions: (key) => (key === "custom:d1" ? [action] : []) })).toEqual([action]);
    expect(actionsOf({})).toEqual([]);
  });
});
