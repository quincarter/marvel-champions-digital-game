import type { GameState, PlayerId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { seedShadowlandComposed, type ShadowlandRunStop } from "../../campaign/dev-fixtures.js";
import { battlesOf, patch, play } from "../battle-story-testing.js";
import { blackFlowerView, bloomChange, type Bloom } from "./black-flower.js";

const { battle } = battlesOf<ShadowlandRunStop>("shadowland", seedShadowlandComposed);

const bloomOf = (game: GameState, playerId: PlayerId): Bloom =>
  blackFlowerView(game).find((bloom) => bloom.playerId === playerId)!;

/** The counters on `playerId`'s card set by hand, then its own Action used for real. */
const useCorruption = (game: GameState, playerId: PlayerId, counters: number): GameState => {
  const { instanceId } = bloomOf(game, playerId);
  const ready = patch(game, instanceId, { counters: { corruption: counters }, exhausted: false });
  return play(ready, {
    type: "useAbility",
    playerId,
    cardInstanceId: instanceId,
    abilityId: "65072a.creeping-corruption-action" as never,
    payment: [],
  }).state;
};

describe("the black flower", () => {
  it("has a flower for each player in seat order, opening a petal for the counter the card's Action places", async () => {
    const game = await battle("fresh");
    const seats = game.players.map((player) => player.playerId);
    expect(blackFlowerView(game).map((bloom) => [bloom.playerId, bloom.open])).toEqual(seats.map((id) => [id, 0]));
    const first = game.firstPlayerId;
    const after = useCorruption(game, first, 2);
    expect(bloomOf(after, first)).toMatchObject({ counters: 3, open: 3, bloomed: false });
    expect(bloomChange(bloomOf(game, first), bloomOf(after, first))).toEqual({ petals: 3, bloomed: false });
    // The other hero's flower did not move.
    const other = seats.find((id) => id !== first)!;
    expect(bloomChange(bloomOf(game, other), bloomOf(after, other))).toBeNull();
  }, 120_000);

  it("is in full bloom once the fifth counter turns the card over, though its counters start again", async () => {
    const game = await battle("fresh");
    const first = game.firstPlayerId;
    const flipped = useCorruption(game, first, 4);
    expect(bloomOf(flipped, first)).toMatchObject({ counters: 0, open: 5, bloomed: true });
    const four = patch(game, bloomOf(game, first).instanceId, { counters: { corruption: 4 } });
    expect(bloomChange(bloomOf(four, first), bloomOf(flipped, first))).toEqual({ petals: 1, bloomed: true });
  }, 120_000);

  it("closes petals as counters are removed, and draws nothing new for a first look", async () => {
    const game = await battle("fresh");
    const first = game.firstPlayerId;
    const { instanceId } = bloomOf(game, first);
    const three = patch(game, instanceId, { counters: { corruption: 3 } });
    const one = patch(game, instanceId, { counters: { corruption: 1 } });
    expect(bloomChange(bloomOf(three, first), bloomOf(one, first))).toEqual({ petals: -2, bloomed: false });
    expect(bloomChange(undefined, bloomOf(three, first))).toBeNull();
  }, 120_000);
});
