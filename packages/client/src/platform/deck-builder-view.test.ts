import { describe, expect, test } from "vitest";
import {
  DECK_BUILDER_VIEW_KEY,
  DEFAULT_DECK_BUILDER_VIEW,
  deckBuilderView,
  rememberDeckBuilderView,
  rememberDeckListSort,
} from "./deck-builder-view.js";

const memory = (initial: Record<string, string> = {}) => {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  };
};

describe("deck builder view between visits (issue #531)", () => {
  test("nothing stored, or junk, is the default view", () => {
    expect(deckBuilderView(memory())).toEqual(DEFAULT_DECK_BUILDER_VIEW);
    expect(deckBuilderView(memory({ [DECK_BUILDER_VIEW_KEY]: "{not json" }))).toEqual(DEFAULT_DECK_BUILDER_VIEW);
  });

  test("sort, kept filters and the card/list view come back; search text and aspect are not kept", () => {
    const storage = memory();
    rememberDeckBuilderView(
      {
        sort: { primary: "aspect", secondary: "type" },
        filter: {
          type: "ally",
          cost: 2,
          resource: "mental",
          trait: "Avenger" as never,
          packCodes: ["core", "gob"],
          cycleIds: ["core", "wave1"],
          hideBasic: true,
          hideLocked: true,
          lockedPackCodes: ["gob"],
          text: "x",
          aspect: "justice",
        },
        poolView: "list",
        deckSort: "name",
      },
      storage,
    );
    expect(deckBuilderView(storage)).toEqual({
      sort: { primary: "aspect", secondary: "type" },
      filter: {
        type: "ally",
        cost: 2,
        resource: "mental",
        trait: "Avenger",
        packCodes: ["core", "gob"],
        cycleIds: ["core", "wave1"],
        hideBasic: true,
        hideLocked: true,
      },
      poolView: "list",
      deckSort: "name",
    });
  });

  test("an unknown field value falls back for that field alone", () => {
    const storage = memory({
      [DECK_BUILDER_VIEW_KEY]: JSON.stringify({
        sort: { primary: "bogus", secondary: "cost" },
        filter: { type: "villain", cost: -1, resource: "plasma", trait: 3 },
        poolView: "table",
      }),
    });
    expect(deckBuilderView(storage)).toEqual({
      // Match has no Then (#1135), so the saved second key goes with the unknown first.
      sort: { primary: "match", secondary: null },
      filter: {},
      poolView: "grid",
      deckSort: "aspect",
    });
  });

  test("a second key saved under Name or Match is dropped (#1135)", () => {
    const storage = memory({
      [DECK_BUILDER_VIEW_KEY]: JSON.stringify({ sort: { primary: "name", secondary: "cost" } }),
    });
    expect(deckBuilderView(storage).sort).toEqual({ primary: "name", secondary: null });
  });

  test("a single pack or wave an older view kept comes back as a list of one (issue #977)", () => {
    const storage = memory({
      [DECK_BUILDER_VIEW_KEY]: JSON.stringify({ filter: { packCode: "core", cycleId: "wave1", hideHero: "yes" } }),
    });
    expect(deckBuilderView(storage).filter).toEqual({ packCodes: ["core"], cycleIds: ["wave1"] });
    const lists = memory({
      [DECK_BUILDER_VIEW_KEY]: JSON.stringify({ filter: { packCodes: ["core", 3, "", "core"], cycleIds: [] } }),
    });
    expect(deckBuilderView(lists).filter).toEqual({ packCodes: ["core"] });
  });

  test("a deck list sort comes back, and setting it leaves the rest of the view alone (issue #594)", () => {
    const storage = memory();
    rememberDeckBuilderView({ ...DEFAULT_DECK_BUILDER_VIEW, poolView: "list" }, storage);
    rememberDeckListSort("cost", storage);
    expect(deckBuilderView(storage).deckSort).toBe("cost");
    expect(deckBuilderView(storage).poolView).toBe("list");
    rememberDeckBuilderView({ ...deckBuilderView(storage), deckSort: "nonsense" as "cost" }, storage);
    expect(deckBuilderView(storage).deckSort).toBe("aspect");
  });
});
