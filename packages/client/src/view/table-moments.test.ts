import type { CardId } from "@mc/content";
import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import type { Removal } from "./table-changes.js";
import { holderRect, TableMoments } from "./table-moments.js";

const id = (name: string): InstanceId => name as InstanceId;
const removal = (name: string): Removal => ({
  instanceId: id(name),
  cardId: name as unknown as CardId,
  playerId: "p1" as PlayerId,
  zone: "removedFromGame",
});
const move = (to: string) => ({
  instanceId: id("stone"),
  cardId: "16149" as unknown as CardId,
  from: id("a"),
  to: id(to),
});

describe("cards changing holder (issue #1655)", () => {
  test("only the newest move of a card is shown", () => {
    const moments = new TableMoments();
    moments.addHandOver(move("b"));
    moments.addHandOver(move("c"));
    expect(moments.handOvers(0, 1000, true).map((entry) => entry.handOver.to)).toEqual(["c"]);
  });

  test("one covered part way through starts again, and one seen to its end is gone", () => {
    const moments = new TableMoments();
    moments.addHandOver(move("b"));
    const [entry] = moments.handOvers(0, 1000, true);
    entry!.startedAt = 0;
    expect(moments.handOvers(900, 1000, false)[0]!.startedAt).toBeNull();
    expect(moments.handOvers(5000, 1000, true)).toHaveLength(1);
    entry!.startedAt = 5000;
    expect(moments.handOvers(6000, 1000, true)).toEqual([]);
  });
});

describe("cards removed from the game (issue #1655)", () => {
  test("a strip not shown yet takes in later cards; one on screen does not", () => {
    const moments = new TableMoments();
    moments.addRemovals("removedFromGame", [removal("one")]);
    moments.addRemovals("removedFromGame", [removal("two")]);
    const strip = moments.removal(0, 5000, true)!;
    expect(strip.cards.map((card) => card.instanceId)).toEqual(["one", "two"]);
    strip.shownAt = 0;
    moments.addRemovals("removedFromGame", [removal("three")]);
    expect(moments.removal(100, 5000, true)).toBe(strip);
    expect(moments.removal(5000, 5000, true)!.cards.map((card) => card.instanceId)).toEqual(["three"]);
  });

  test("a dismissed strip does not come back once the table is uncovered", () => {
    const moments = new TableMoments();
    moments.addRemovals("removedFromGame", [removal("one")]);
    moments.dismiss(moments.removal(0, 5000, true)!);
    expect(moments.removal(100, 5000, false)).toBeNull();
    expect(moments.removal(200, 5000, true)).toBeNull();
  });
});

describe("where a holder is, when it has no place of its own on screen (issue #1655)", () => {
  const zone = (x: number) => ({ x, y: 0, width: 10, height: 10 });
  const zones = { me: zone(1), playArea: zone(2), team: zone(3), threat: zone(4), enemies: zone(5) };
  const player = (name: string) => ({
    playerId: name,
    identity: { instanceId: `${name}-hero` },
    playArea: [`${name}-ally`],
  });
  const game = {
    players: [player("p1"), player("p2")],
    instances: { scheme: { cardId: "s" }, minion: { cardId: "m" } },
    cardPool: { s: { type: "side_scheme" }, m: { type: "minion" } },
  } as unknown as GameState;
  const nothing = { hitRects: new Map(), focusRects: new Map() };
  const at = (name: string, seat = "p1") => holderRect(game, id(name), nothing, zones, seat as PlayerId);

  test("an ally scrolled out of view is in the play area, not on the hero", () => {
    expect(at("p1-ally")).toBe(zones.playArea);
    expect(at("p1-hero")).toBe(zones.me);
  });

  test("while a teammate's side is drawn, my cards are on the team's rail", () => {
    expect(at("p1-ally", "p2")).toBe(zones.team);
    expect(at("p2-hero", "p2")).toBe(zones.me);
  });

  test("a scheme is with the schemes, and an enemy with the enemies", () => {
    expect(at("scheme")).toBe(zones.threat);
    expect(at("minion")).toBe(zones.enemies);
  });
});
