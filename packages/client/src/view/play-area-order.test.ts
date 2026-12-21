/** The play area's drawn order (#768, #1584): the sort on its own, then the board model with the setting on a real game. */

import { describe, expect, test } from "vitest";
import { cardOf, type GameState, type InstanceId } from "@mc/engine";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { POOL_DEPS } from "../content/pool.js";
import { boardModel } from "./board-model.js";
import { nextPlayAreaOrder, playAreaCopyKeyOf, sortPlayArea, type PlayAreaSortKey } from "./play-area-order.js";

const card = (id: string, type: string | undefined, cost: number | null, name: string) => ({
  id,
  key: { type, cost, name } satisfies PlayAreaSortKey,
});
const SAMPLE = [
  card("a", "upgrade", 1, "Zeta"),
  card("b", "ally", 3, "alpha"),
  card("c", "support", null, "Mid"),
  card("d", "ally", 1, "Beta"),
  card("e", "resource", 0, "Other"),
  card("f", "support", 1, "Gamma"),
];
const ids = (order: Parameters<typeof sortPlayArea>[1]): string =>
  sortPlayArea(SAMPLE, order, (item) => item.key)
    .map((item) => item.id)
    .join("");

describe("sortPlayArea", () => {
  test("as played returns the list as given", () => {
    expect(ids("played")).toBe("abcdef");
  });

  test("by type: allies, supports, upgrades, then every other type, each group as played", () => {
    expect(ids("type")).toBe("bdcfae");
  });

  test("by cost: cheapest first, a card with no cost last, ties as played", () => {
    // cost 0 (e), cost 1 (a, d, f in play order), cost 3 (b), none (c)
    expect(ids("cost")).toBe("eadfbc");
  });

  test("by name: the name shown, case and accents ignored, ties as played", () => {
    expect(ids("name")).toBe("bdfcea");
  });

  test("never changes the list it is given", () => {
    const before = SAMPLE.map((item) => item.id).join("");
    ids("name");
    expect(SAMPLE.map((item) => item.id).join("")).toBe(before);
  });

  test("equal names keep the order they entered play", () => {
    const twins = [card("1", "ally", 1, "Twin"), card("2", "ally", 1, "twin"), card("3", "ally", 1, "Twin")];
    expect(sortPlayArea(twins, "name", (item) => item.key).map((item) => item.id)).toEqual(["1", "2", "3"]);
  });
});

describe("copies side by side (#1584)", () => {
  // Venom's table in the issue: upgrades played in between one another.
  const copy = (id: string, name: string, cost: number, aspect = "basic") => ({
    id,
    key: { type: "upgrade", cost, name, aspect, copyOf: name } satisfies PlayAreaSortKey,
  });
  const TABLE = [
    copy("1", "Symbiote Suit", 2),
    copy("2", "Armored Vest", 1),
    copy("3", "Symbiote Suit", 2),
    copy("4", "Combat Training", 2, "aggression"),
    copy("5", "Armored Vest", 1),
    copy("6", "Symbiote Suit", 2),
  ];
  const drawn = (order: Parameters<typeof sortPlayArea>[1]): string =>
    sortPlayArea(TABLE, order, (item) => item.key)
      .map((item) => item.id)
      .join("");

  test("by type: each card's copies together, where its first copy entered play", () => {
    expect(drawn("type")).toBe("136254");
  });

  test("by cost: copies together inside a cost, the first card played first", () => {
    expect(drawn("cost")).toBe("251364");
  });

  test("as played still keeps the engine's order", () => {
    expect(drawn("played")).toBe("123456");
  });

  test("two printings of one card are copies; the same name with another subtitle, or another type, is not", () => {
    // Two printings of one card under different ids (a Basic card reprinted in a later pack): the key never reads the id.
    const core = { id: "first-printing", type: "support", name: "Avengers Mansion" };
    const reprint = { id: "reprint", type: "support", name: "Avengers Mansion" };
    expect(playAreaCopyKeyOf(core)).toBe(playAreaCopyKeyOf(reprint));
    expect(playAreaCopyKeyOf({ type: "ally", name: "Spider-Man", subtitle: "Peter Parker" })).not.toBe(
      playAreaCopyKeyOf({ type: "ally", name: "Spider-Man", subtitle: "Miles Morales" }),
    );
    expect(playAreaCopyKeyOf({ type: "ally", name: "Hawkeye" })).not.toBe(
      playAreaCopyKeyOf({ type: "upgrade", name: "Hawkeye" }),
    );
    // And the sort keeps a reprint beside the first printing played.
    const table = [core, { id: "x", type: "support", name: "Other" }, reprint].map((card) => ({
      id: card.id,
      key: { type: card.type, cost: 1, name: card.name, copyOf: playAreaCopyKeyOf(card) } satisfies PlayAreaSortKey,
    }));
    expect(sortPlayArea(table, "type", (item) => item.key).map((item) => item.id)).toEqual([
      "first-printing",
      "reprint",
      "x",
    ]);
  });

  test("a card with no copy key groups with nothing", () => {
    const loose = [card("a", "ally", 1, "A"), card("b", "ally", 1, "B"), card("c", "ally", 1, "A")];
    expect(sortPlayArea(loose, "type", (item) => item.key).map((item) => item.id)).toEqual(["a", "b", "c"]);
  });
});

describe("by aspect (#1584)", () => {
  const of = (id: string, aspect: string | undefined, type = "upgrade") => ({
    id,
    key: { type, cost: 1, name: id, aspect } satisfies PlayAreaSortKey,
  });

  test("the hero's own cards, then each aspect, then Basic, then a card with none; each as by type", () => {
    const cards = [
      of("basic", "basic"),
      of("none", undefined),
      of("prot", "protection"),
      of("sigUpgrade", "hero:venom"),
      of("agg", "aggression"),
      of("pool", "pool"),
      of("sigAlly", "hero:venom", "ally"),
      of("lead", "leadership"),
      of("just", "justice"),
    ];
    expect(sortPlayArea(cards, "aspect", (item) => item.key).map((item) => item.id)).toEqual([
      "sigAlly",
      "sigUpgrade",
      "agg",
      "just",
      "lead",
      "prot",
      "pool",
      "basic",
      "none",
    ]);
  });
});

test("the Sort button steps through every order, then back to as played", () => {
  const seen = ["played" as Parameters<typeof nextPlayAreaOrder>[0]];
  for (let step = 0; step < 5; step += 1) seen.push(nextPlayAreaOrder(seen[seen.length - 1]!));
  expect(seen).toEqual(["played", "type", "cost", "aspect", "name", "played"]);
});

async function gameWithCardsInPlay(): Promise<{ state: GameState; played: readonly InstanceId[] }> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 7,
  });
  const game = store.state.game!;
  const player = game.players[0]!;
  // Put every ally, support and upgrade the hero owns into play, in a deliberately jumbled order.
  const played = [...player.hand, ...player.deck]
    .filter((id) => ["ally", "support", "upgrade"].includes(cardOf(game, id)?.type ?? ""))
    .reverse();
  const state: GameState = {
    ...game,
    players: game.players.map((p, i) =>
      i === 0
        ? {
            ...p,
            hand: p.hand.filter((id) => !played.includes(id)),
            deck: p.deck.filter((id) => !played.includes(id)),
            playArea: [...p.playArea, ...played],
          }
        : p,
    ),
  };
  return { state, played };
}

describe("boardModel play area order (#768)", () => {
  const drawn = (state: GameState, order: Parameters<typeof boardModel>[4]): string[] =>
    boardModel(state, state.players[0]!.playerId, POOL_DEPS, null, order).myPlayArea.map((panel) => panel.instanceId);

  test("as played is the default and follows the engine's list", async () => {
    const { state, played } = await gameWithCardsInPlay();
    expect(played.length).toBeGreaterThan(3);
    expect(boardModel(state, state.players[0]!.playerId, POOL_DEPS).myPlayArea.map((p) => p.instanceId)).toEqual(
      drawn(state, "played"),
    );
    expect(drawn(state, "played")).toEqual(played.filter((id) => drawn(state, "played").includes(id)));
  });

  test("by type groups allies, supports, upgrades; by cost and by name sort; the engine's order is untouched", async () => {
    const { state } = await gameWithCardsInPlay();
    const before = [...state.players[0]!.playArea];
    const typeOf = (id: string): string => cardOf(state, id as InstanceId)?.type ?? "";
    const costOf = (id: string): number => {
      const c = cardOf(state, id as InstanceId);
      return c && "cost" in c && typeof c.cost === "number" ? c.cost : Number.POSITIVE_INFINITY;
    };

    const byType = drawn(state, "type").map(typeOf);
    expect(
      [...byType].sort((a, b) => ["ally", "support", "upgrade"].indexOf(a) - ["ally", "support", "upgrade"].indexOf(b)),
    ).toEqual(byType);
    const byCost = drawn(state, "cost").map(costOf);
    expect([...byCost].sort((a, b) => a - b)).toEqual(byCost);
    const names = boardModel(state, state.players[0]!.playerId, POOL_DEPS, null, "name").myPlayArea.map((p) => p.name);
    expect([...names].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true }))).toEqual(
      names,
    );
    // Same cards in every order.
    expect([...drawn(state, "cost")].sort()).toEqual([...drawn(state, "played")].sort());
    expect([...drawn(state, "aspect")].sort()).toEqual([...drawn(state, "played")].sort());
    expect(state.players[0]!.playArea).toEqual(before);
  });

  test("every order but as played puts copies of a card side by side (#1584)", async () => {
    const { state } = await gameWithCardsInPlay();
    const nameOf = (id: string): string => cardOf(state, id as InstanceId)?.name ?? "";
    const played = drawn(state, "played").map(nameOf);
    // The deck brings copies, and the jumble splits at least one of them up.
    const split = (names: readonly string[]): boolean =>
      names.some((name, index) => index > 0 && names.indexOf(name) < index - 1 && names[index - 1] !== name);
    expect(split(played)).toBe(true);
    for (const order of ["type", "cost", "aspect", "name"] as const) {
      expect(split(drawn(state, order).map(nameOf)), order).toBe(false);
    }
  });
});

describe("boardModel hand order (#1584)", () => {
  const handOf = (state: GameState, order: "played" | "type" | "cost" | "aspect" | "name"): string[] =>
    boardModel(state, state.players[0]!.playerId, POOL_DEPS, null, "played", null, true, order).hand.map(
      (card) => card.instanceId,
    );

  /** A real game with the whole deck in hand, in a jumbled order, so it holds every type and copies apart. */
  const gameWithFullHand = async (): Promise<GameState> => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 7,
    });
    const game = store.state.game!;
    return {
      ...game,
      players: game.players.map((p, i) => (i === 0 ? { ...p, hand: [...p.hand, ...p.deck].reverse(), deck: [] } : p)),
    };
  };

  test("as drawn follows the engine's hand; the others sort it and leave the engine's hand untouched", async () => {
    const state = await gameWithFullHand();
    const engineHand = [...state.players[0]!.hand];
    expect(engineHand.length).toBeGreaterThan(1);
    expect(handOf(state, "played")).toEqual(engineHand);
    const rank = ["ally", "support", "upgrade", "event", "resource"];
    const typeRanks = handOf(state, "type").map((id) => {
      const at = rank.indexOf(cardOf(state, id as InstanceId)?.type ?? "");
      return at === -1 ? rank.length : at;
    });
    expect(typeRanks).toEqual([...typeRanks].sort((a, b) => a - b));
    for (const order of ["type", "cost", "aspect", "name"] as const) {
      expect([...handOf(state, order)].sort(), order).toEqual([...engineHand].sort());
    }
    expect(state.players[0]!.hand).toEqual(engineHand);
  });

  test("every order but as drawn puts copies of a card side by side", async () => {
    const state = await gameWithFullHand();
    const nameOf = (id: string): string => cardOf(state, id as InstanceId)?.name ?? "";
    const split = (names: readonly string[]): boolean =>
      names.some((name, index) => index > 0 && names.indexOf(name) < index - 1 && names[index - 1] !== name);
    expect(split(handOf(state, "played").map(nameOf))).toBe(true);
    for (const order of ["type", "cost", "aspect", "name"] as const) {
      expect(split(handOf(state, order).map(nameOf)), order).toBe(false);
    }
  });
});
