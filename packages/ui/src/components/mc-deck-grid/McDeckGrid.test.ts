// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "./mc-deck-grid.js";
import type { DeckGridItem, DeckGridModel } from "./mc-deck-grid.types.js";

afterEach(() => document.body.replaceChildren());

const item = (id: string, over: Partial<DeckGridItem> = {}): DeckGridItem => ({
  id,
  cardId: `card-${id}`,
  picture: { src: null, missing: "no picture" },
  lines: [{ text: `Deck ${id}`, size: 14, height: 19 }],
  stripe: ["#c62828"],
  heavy: false,
  ...over,
});

const model = (over: Partial<DeckGridModel> = {}): DeckGridModel => ({
  mode: "grid",
  minTile: 176,
  items: [item("a"), item("b")],
  emptyText: null,
  loading: false,
  ...over,
});

async function grid(m: DeckGridModel): Promise<HTMLElementTagNameMap["mc-deck-grid"]> {
  const el = document.createElement("mc-deck-grid");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-deck-grid", () => {
  it("draws a tile a deck with the hero card and its own focus stop", async () => {
    const el = await grid(model());
    const tiles = [...el.shadowRoot!.querySelectorAll("mc-picture-card")];
    expect(tiles.map((tile) => tile.getAttribute("card-id"))).toEqual(["card-a", "card-b"]);
    expect(tiles.map((tile) => tile.getAttribute("stop-key"))).toEqual(["deck:a", "deck:b"]);
    expect(el.shadowRoot!.querySelector(".grid")!.getAttribute("style")).toContain("--mc-min-tile:176px");
  });

  it("opens a deck from a tile and says so as open:<id>", async () => {
    const el = await grid(model());
    const keys: string[] = [];
    el.addEventListener("mc-activate", (event) => keys.push((event as CustomEvent<{ key: string }>).detail.key));
    el.shadowRoot!.querySelector("mc-picture-card")!.dispatchEvent(
      new CustomEvent("mc-activate", { detail: { key: "x" }, bubbles: true, composed: true }),
    );
    expect(keys).toEqual(["open:a"]);
  });

  it("draws a deck row a deck and relays its open and its dimmed pick", async () => {
    const row = { deckId: "a", name: "A", source: "", stamps: [], verdict: "", legal: true, picture: null } as const;
    const el = await grid(
      model({
        mode: "list",
        items: [
          item("a", {
            row: { ...row, seatLabel: "Pick", disabled: "Not legal", openStop: "deck:a", pickStop: "pick:a" },
          }),
        ],
      }),
    );
    const heard: unknown[] = [];
    el.addEventListener("mc-activate", (event) => heard.push((event as CustomEvent).detail));
    const deckRow = el.shadowRoot!.querySelector("mc-deck-row")!;
    deckRow.dispatchEvent(new CustomEvent("mc-deck-open", { detail: { deckId: "a" }, bubbles: true, composed: true }));
    deckRow.dispatchEvent(
      new CustomEvent("mc-deck-pick", { detail: { deckId: "a", disabled: true }, bubbles: true, composed: true }),
    );
    expect(heard).toEqual([{ key: "open:a" }, { key: "pick:a", disabled: true }]);
  });

  it("says what stands in for the decks", async () => {
    const el = await grid(model({ items: [], emptyText: "No deck matches that." }));
    expect((el.shadowRoot!.querySelector("mc-empty-state") as HTMLElement & { message: string }).message).toBe(
      "No deck matches that.",
    );
  });
});
