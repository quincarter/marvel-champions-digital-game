import { describe, expect, it } from "vitest";
import { CORE_STARTER_DECKS, deckFromStarterDeck } from "@mc/content";
import { PackLeases } from "../../art/pack-art.js";
import type { DeckOption } from "../../view/deck-list-model.js";
import { deckDetailsOf } from "../../view/room-deck-details-model.js";
import { pickerRows } from "../../view/room-deck-picker-model.js";
import { currentPool } from "../../content/pool.js";
import { deckDetailsModelOf, deckGridModelOf, MIN_TILE } from "./room-picker-models.js";

const optionOf = (over: Partial<DeckOption> = {}, kind: "precon" | "userBuilt" = "precon"): DeckOption => {
  const deck = deckFromStarterDeck(CORE_STARTER_DECKS[0]!, "poolv1");
  return {
    deck: kind === "precon" ? deck : { ...deck, source: { kind: "userBuilt" } },
    identityName: "Hero",
    legal: true,
    problems: [],
    unscripted: [],
    poolChanged: false,
    seatable: true,
    blockedReason: null,
    warning: null,
    ...over,
  } as unknown as DeckOption;
};

const leases = new PackLeases();
const grid = (rows: ReturnType<typeof pickerRows>, over: Partial<Parameters<typeof deckGridModelOf>[0]> = {}) =>
  deckGridModelOf({ rows, loading: false, none: false, mode: "grid", selected: null, narrow: true, leases, ...over });

describe("deckGridModelOf", () => {
  it("says it is loading, that there are no decks, or that none match, in place of the decks", () => {
    expect(grid([], { loading: true })).toMatchObject({ loading: true, items: [] });
    expect(grid([], { loading: true }).emptyText).toBeTruthy();
    expect(grid([], { none: true }).emptyText).toMatch(/no decks on this device/i);
    expect(grid([]).emptyText).toBe("No deck matches that.");
  });

  it("asks for a narrower tile on a phone", () => {
    expect(grid([]).minTile).toBe(MIN_TILE.narrow);
    expect(grid([], { narrow: false }).minTile).toBe(MIN_TILE.wide);
  });

  it("makes a tile with a stripe and a status line, and no row", () => {
    const rows = pickerRows([optionOf()], "");
    const tile = grid(rows).items[0]!;
    expect(tile.row).toBeUndefined();
    expect(tile.stripe.length).toBeGreaterThan(0);
    expect(tile.lines).toHaveLength(3);
    expect(tile.lines[2]!.text).toMatch(/cards/);
    expect(tile.cardId).toBe(rows[0]!.cardId);
  });

  it("makes a list row that opens the deck, whose Pick says why it cannot be used and still presses", () => {
    const rows = pickerRows([optionOf({ seatable: false, blockedReason: "Needs 40 cards." })], "");
    const row = grid(rows, { mode: "list" }).items[0]!.row!;
    expect(row).toMatchObject({
      openStop: `deck:${rows[0]!.id}`,
      pickStop: `pick:${rows[0]!.id}`,
      pickWhenDisabled: true,
      status: "blocked",
    });
    expect(row.disabled).toBeTruthy();
    expect(row.verdict).toMatch(/not usable/i);
  });

  it("gives an enabled, quiet row to a deck that can be seated, and marks the one in the seat", () => {
    const rows = pickerRows([optionOf()], "", {
      hero: optionOf().deck.identityCardId as string,
      name: optionOf().deck.name,
    });
    const row = grid(rows, { mode: "list" }).items[0]!;
    expect(row.row!.disabled).toBeNull();
    expect(row.heavy).toBe(true);
    expect(row.row!.verdict).toMatch(/seat|chosen|current|in/i);
  });

  it("marks the selected deck's frame", () => {
    const rows = pickerRows([optionOf()], "");
    expect(grid(rows, { selected: rows[0]!.id }).items[0]!.heavy).toBe(true);
    expect(grid(rows).items[0]!.heavy).toBe(false);
  });
});

describe("deckDetailsModelOf", () => {
  const details = (over: Partial<DeckOption> = {}) =>
    deckDetailsOf(pickerRows([optionOf(over)], "")[0]!, currentPool());

  it("has the use, edit and close actions, with Edit a copy for a precon and no Edit for a community deck", () => {
    const model = deckDetailsModelOf(details(), leases);
    expect(model.use.look).toBe("primary");
    expect(model.edit).toMatchObject({ look: "secondary" });
    expect(model.close.look).toBe("secondary");
    expect(model.tiles.length).toBeGreaterThan(0);
    expect(model.groups.length).toBeGreaterThan(0);
    expect(deckDetailsModelOf({ ...details(), edit: null }, leases).edit).toBeNull();
  });

  it("dims Use with the reason when the deck cannot be seated, and says why in words", () => {
    const model = deckDetailsModelOf(details({ seatable: false, blockedReason: "Needs 40 cards." }), leases);
    expect(model.use).toMatchObject({ look: "secondary", disabled: expect.any(String) });
    expect(model.status).toMatch(/not usable/i);
  });
});

describe("a deck with an identity printing (issue #1186)", () => {
  const printed = (): DeckOption => {
    const option = optionOf();
    return { ...option, deck: { ...option.deck, identityPrinting: "x.t.1g" } } as unknown as DeckOption;
  };

  it("carries the printing through the row and the details, for the hero picture", () => {
    const row = pickerRows([printed()], "")[0]!;
    expect(row.identityPrinting).toBe("x.t.1g");
    expect(deckDetailsOf(row, currentPool()).identityPrinting).toBe("x.t.1g");
    expect(pickerRows([optionOf()], "")[0]!.identityPrinting).toBeUndefined();
  });
});
