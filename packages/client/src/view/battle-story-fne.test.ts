import { describe, expect, test } from "vitest";
import type { Adjustment, GameEvent, GameState, LogValue } from "@mc/engine";
import { battleOpening } from "./battle-story-model.js";
import { seedFneComposed, type FneBattleStop } from "../campaign/dev-fixtures.js";
import {
  battlesOf,
  clear,
  defeat,
  find,
  first,
  heroForm,
  number,
  patch,
  play,
  withLog,
  type Played,
} from "./battle-story-testing.js";

const { battle, opening, lines } = battlesOf<FneBattleStop>("fne", seedFneComposed);
const flag = (value: boolean): LogValue => ({ kind: "flag", value });
const adjust = (game: GameState, adjustment: Adjustment) =>
  play(game, { type: "adjust", playerId: first(game).playerId, adjustment });
const hit = (game: GameState, amount: number) =>
  adjust(game, { kind: "damage", instanceId: game.activeVillainId, amount });

/** `id` revealed from the encounter deck, by both players ending their turn with it near the top. */
function reveal(game: GameState, id: string): Played {
  const card = find(game, id).instanceId;
  const [deckId, piles] = Object.entries(game.encounterDecks).find(([, held]) => held.deck.includes(card))!;
  const rest = piles.deck.filter((other) => other !== card);
  // The first cards go to the villain's boosts, so it is tried a little deeper each time until somebody is dealt it.
  for (let depth = 0; depth < 8; depth++) {
    const deck = [...rest.slice(0, depth), card, ...rest.slice(depth)];
    const stacked = { ...game, encounterDecks: { ...game.encounterDecks, [deckId]: { ...piles, deck } } };
    const turn = play(stacked, { type: "endTurn", playerId: first(stacked).playerId });
    const second = game.players.find((seat) => seat.playerId !== game.firstPlayerId)!;
    const round = play(turn.state, { type: "endTurn", playerId: second.playerId });
    if (round.state.instances[card]?.attachedTo === game.activeVillainId)
      // `play` runs the whole villain phase as one command, up to a loss; at the table its choices split it.
      return { state: round.state, events: round.events.filter((event) => event.type !== "gameEnded") };
  }
  throw new Error(`${id} never reached the villain`);
}

/** Each Art piece's own Hero Action, which takes it from the villain. */
const TAKE: Readonly<Record<string, string>> = {
  "60122": "60122.impossible-object-action",
  "60123": "60123.inspiring-pottery-action",
  "60124": "60124.replica-shield-action",
  "60125": "60125.stunning-landscape-action",
};

describe("Fear No Evil's battle lines", () => {
  test("each underling speaks for themself, in whichever scenario they turn up", async () => {
    const node = "art-museum-heist";
    for (const [villain, id] of [
      ["hammerhead", "art-hammerhead"],
      ["bullseye", "art-bullseye"],
      ["electro", "art-electro"],
      ["purple_man", "art-purple-man"],
      ["typhoid_mary", "art-mary"],
    ] as const)
      expect(opening(withLog(await battle({ node, villain }), { checks: number(0) }), node), villain).toEqual([
        "art-opening",
        id,
      ]);
  }, 60_000);

  test("Art Museum Heist: late to the scene, with Mary's help, and a piece taken back", async () => {
    const node = "art-museum-heist";
    const game = await battle({ node, villain: "typhoid_mary" });
    expect(opening(withLog(game, { checks: number(1) }), node)).toEqual(["art-opening", "art-late", "art-mary"]);
    const trusted = withLog(game, { trustEstablished: flag(true) });
    expect(opening(trusted, node)).toContain("art-mary-ally");
    expect(opening(withLog(trusted, { maryDefeated: flag(true) }), node)).not.toContain("art-mary-ally");
    // The setup picks her side at random: she speaks under the name on it, not the card's.
    for (const [side, name] of [
      ["A", "Bloody Mary"],
      ["B", "Typhoid Mary"],
    ] as const) {
      const turned = { ...game, villains: game.villains.map((villain) => ({ ...villain, side })) } as GameState;
      const line = battleOpening(turned, { scenarioId: node, campaign: { campaignId: "fne", nodeId: node } }).at(-1);
      expect(line?.speaker?.name).toBe(name);
    }
    expect(lines(node, clear(heroForm(game), "60113a"))).toContain("art-mary-trust");
    // The piece the villain started with, taken by exhausting the hero.
    const ready = heroForm(game);
    const held = Object.values(ready.instances).find(
      (card) => /^6012[2-5]$/.test(card.cardId as string) && card.attachedTo === ready.activeVillainId,
    )!;
    const taken = play(ready, {
      type: "useAbility",
      playerId: first(ready).playerId,
      cardInstanceId: held.instanceId,
      abilityId: TAKE[held.cardId as string] as never,
      payment: [],
      costSelection: { branch: 1 },
    });
    expect(lines(node, taken)).toContain("art-piece");
  }, 60_000);

  test("The Getaway: catching up, and the tanker", async () => {
    const node = "the-getaway";
    const game = await battle({ node, villain: "bullseye" });
    expect(opening(game, node)).toEqual(["getaway-opening", "getaway-bullseye"]);
    expect(lines(node, clear(heroForm(game), "60128a"))).toContain("getaway-alongside");
    // His second stage brings the spine. One prevented point short of breaking, pulling alongside hits him for 4.
    const armored = hit(heroForm(game), 40).state;
    const spine = find(armored, "60068a");
    expect(spine.attachedTo).toBe(armored.activeVillainId);
    const struck = clear(patch(armored, spine.instanceId, { damage: 5 }), "60128a");
    expect(lines(node, struck)).toContain("getaway-bullseye-spine");
    expect(lines(node, { state: game, events: defeat("schemeDefeated", "60131") })).toEqual(["getaway-tanker"]);
  }, 60_000);

  test("Stop the Presses!: any reporter losing stamina, once play has begun", async () => {
    const node = "stop-the-presses";
    const game = await battle({ node, villain: "electro" });
    expect(opening(game, node)).toEqual(["presses-opening", "presses-electro"]);
    const spent = (cardId: string): GameEvent[] => {
      const reporter = Object.values(game.instances).find((card) => (card.cardId as string) === cardId)!;
      return [
        { type: "counterRemoved", instanceId: reporter.instanceId, counterType: "stamina" },
      ] as unknown as GameEvent[];
    };
    const reporters = Object.values(game.instances).filter((card) => /^6015[3-6]$/.test(card.cardId as string));
    expect(reporters.length).toBeGreaterThan(0);
    for (const { cardId } of reporters)
      expect(lines(node, { state: game, events: spent(cardId as string) }), cardId as string).toEqual([
        "presses-stamina",
      ]);
    // The stamina a mark costs them is taken in setup, before the battle has begun.
    const setup = [
      ...spent(reporters[0]!.cardId as string),
      { type: "stepChanged", from: { phase: "setup" }, to: { phase: "player" } } as unknown as GameEvent,
    ];
    expect(lines(node, { state: game, events: setup })).toEqual([]);
  }, 60_000);

  test("Protection Racket and The Raft Breakout open on their own scenario", async () => {
    const racket = await battle({ node: "protection-racket", villain: "hammerhead" });
    expect(opening(racket, "protection-racket")).toEqual(["racket-opening", "racket-hammerhead"]);
    expect(lines("protection-racket", reveal(racket, "60089"))).toContain("racket-hammerhead-gun");
    for (const [id, line] of [
      ["60139", "racket-owner"],
      ["60140", "racket-man-bull"],
    ] as const)
      expect(lines("protection-racket", { state: racket, events: defeat("characterDefeated", id) })).toEqual([line]);
    const marked = await battle({ node: "the-raft-breakout", villain: "purple_man" });
    const raft = withLog(marked, { checks: number(0) });
    expect(opening(raft, "the-raft-breakout")).toEqual(["raft-opening", "raft-purple-man"]);
    for (const id of ["60144", "60145", "60146", "60147", "60148", "60149"])
      expect(lines("the-raft-breakout", { state: raft, events: defeat("characterDefeated", id) }), id).toEqual([
        "raft-prisoner",
      ]);
  }, 60_000);

  test("Kingpin: what the city read this morning, and the moment he stands up", async () => {
    const node = "kingpin";
    const game = await battle({ node });
    expect(opening(withLog(game, { "completed.stop-the-presses": flag(true) }), node)).toEqual([
      "kingpin-opening",
      "kingpin-opening-nemesis",
      "kingpin-opening-press",
    ]);
    expect(opening(withLog(game, { "completed.stop-the-presses": flag(false) }), node)).toContain(
      "kingpin-opening-no-press",
    );
    // Enough support counters for both heroes, then the villain phase begins.
    const ready = patch(game, find(game, "60163a").instanceId, { counters: { support: 6 } });
    const turn = play(ready, { type: "endTurn", playerId: first(ready).playerId });
    const second = ready.players.find((seat) => seat.playerId !== ready.firstPlayerId)!;
    const round = play(turn.state, { type: "endTurn", playerId: second.playerId });
    // A loss in the same villain phase is dropped, as in `reveal`.
    const events = round.events.filter((event) => event.type !== "gameEnded");
    expect(lines(node, { state: round.state, events })).toContain("kingpin-endgame");
    expect(lines(node, reveal(game, "60165"))).toContain("kingpin-wesley");
    expect(lines(node, reveal(game, "60168"))).toContain("kingpin-vanessa");
  }, 60_000);
});
