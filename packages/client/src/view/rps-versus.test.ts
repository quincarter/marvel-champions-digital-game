import type { GameEvent, GameState, InstanceId } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { codeOf } from "../store/dev-game-steps.js";
import { startDeadpoolQaGame } from "../store/dev-qa-deadpool-game.js";
import { SessionStore } from "../store/session-store.js";
import type { BackOutTrailEntry } from "./back-out.js";
import { rpsVersusOf, versusFrameAt, versusLayout, versusWords, VERSUS_TIMING } from "./rps-versus.js";

const [ENERGY, MENTAL, PHYSICAL, WILD] = ["44046", "44044", "44043", "44031"];

describe("Rock, Paper, Scissors as a versus scene (issue #1655)", () => {
  let game: GameState;
  let entry: BackOutTrailEntry;
  let chosen: InstanceId;
  let discarded: InstanceId;

  beforeAll(async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startDeadpoolQaGame(store, "rockPaperScissors");
    const example = (type: string) => {
      const actions = store.state.legal!.actions;
      if (actions.kind !== "turn") throw new Error("not a turn");
      return actions.legal
        .map((legal) => legal.example)
        .find(
          (command) =>
            command.type === type &&
            "cardInstanceId" in command &&
            codeOf(store.state.game!, command.cardInstanceId) === "44056",
        )!;
    };
    expect(await store.dispatch(example("playCard"))).toBe(true);
    chosen = store.state.game!.players[0]!.hand[0]!;
    discarded = store.state.game!.players[0]!.deck[0]!;
    const use = example("useAbility");
    expect(await store.dispatch({ ...use, costChoices: { pick: [chosen] } } as typeof use)).toBe(true);
    game = store.state.game!;
    entry = store.state.commandTrail.at(-1)!;
  }, 60_000);

  /** The same use with other cards in the two seats, and the discarded card taken to hand or left. */
  const staged = (mine: string, theirs: string, won: boolean) => {
    const as = (id: InstanceId, cardId: string) => ({ ...game.instances[id]!, cardId: cardId as never });
    const playerId = game.players[0]!.playerId;
    const taken = (event: GameEvent): boolean =>
      event.type === "cardMoved" && event.instanceId === discarded && event.to.kind === "hand";
    const move = {
      type: "cardMoved",
      instanceId: discarded,
      cardId: theirs,
      from: { kind: "discard", playerId },
      to: { kind: "hand", playerId },
    } as unknown as GameEvent;
    const events = [...entry.events.filter((event) => !taken(event)), ...(won ? [move] : [])];
    const at: GameState = {
      ...game,
      instances: { ...game.instances, [chosen]: as(chosen, mine), [discarded]: as(discarded, theirs) },
    };
    return { spot: rpsVersusOf({ ...entry, events }, at, 9, () => true)!, at, viewer: playerId };
  };

  test("a real use names the card picked and the card discarded, and the engine's result", () => {
    const spot = rpsVersusOf(entry, game, 9, () => true);
    expect(spot).toMatchObject({ chosen, discarded, key: "versus:9" });
    expect(spot!.result === "win").toBe(game.players[0]!.hand.includes(discarded));
  });

  test.each([
    [ENERGY!, MENTAL!, true, "win", "Energy beats Mental", /added to your hand/],
    [MENTAL!, ENERGY!, false, "lose", "Energy beats Mental", /stays in the discard pile/],
    [PHYSICAL!, WILD!, false, "lose", "Wild beats Physical", /stays in the discard pile/],
    [ENERGY!, ENERGY!, false, "tie", "No winner", /stays in the discard pile/],
  ])("%s against %s, taken %s: %s", (mine, theirs, won, result, verdict, outcome) => {
    const { spot, at, viewer } = staged(mine, theirs, won);
    expect(spot.result).toBe(result);
    const words = versusWords(spot, at, viewer);
    expect(words.verdict).toBe(verdict);
    expect(words.outcome).toMatch(outcome);
    expect(versusWords(spot, at, null).outcome).not.toMatch(/your hand/);
  });

  test("no scene for another command, or a use still being resolved", () => {
    expect(
      rpsVersusOf({ ...entry, command: { ...entry.command, type: "endTurn" } as never }, game, 1, () => true),
    ).toBeNull();
    const open = entry.events.filter((event) => event.type !== "abilityResolved");
    expect(rpsVersusOf({ ...entry, events: open }, game, 1, () => true)).toBeNull();
  });

  test("another player's hidden hand: the scene names neither the card picked nor its resource", () => {
    const { at, viewer } = staged(ENERGY!, MENTAL!, true);
    const asked: string[] = [];
    const move = { type: "cardMoved", instanceId: discarded, from: { kind: "discard" }, to: { kind: "hand" } };
    const events = [...entry.events, move as unknown as GameEvent];
    const spot = rpsVersusOf({ ...entry, events }, at, 9, (player) => {
      asked.push(player);
      return false;
    })!;
    expect(asked).toEqual([viewer]);
    expect(spot).toMatchObject({ chosen: null, why: null, discarded, result: "win" });
    expect(JSON.stringify(spot)).not.toContain(`"${chosen}"`);
    expect(versusWords(spot, at, null).verdict).toBe("The card from hand wins");
  });

  test("the winner shows once the cards have met; reduced motion holds the settled scene", () => {
    expect(versusFrameAt(0, VERSUS_TIMING, false)).toMatchObject({ arrive: 0, verdict: 0, alpha: 1 });
    expect(versusFrameAt(2000, VERSUS_TIMING, false)).toEqual({ arrive: 1, vsScale: 1, verdict: 1, alpha: 1 });
    expect(versusFrameAt(VERSUS_TIMING.endMs!, VERSUS_TIMING, false).alpha).toBe(0);
    expect(versusFrameAt(99_999, { endMs: null }, false).alpha).toBe(1);
    expect(versusFrameAt(0, VERSUS_TIMING, true)).toEqual(versusFrameAt(4499, VERSUS_TIMING, true));
  });

  test.each([
    [375, 667],
    [412, 924],
    [860, 360],
    [1024, 768],
    [1920, 1080],
  ])("at %d x %d both cards and the words fit, side by side", (width, height) => {
    const { chosen: left, discarded: right, title, words } = versusLayout({ x: 0, y: 0, width, height });
    expect(left.x).toBeGreaterThanOrEqual(8);
    expect(right.x + right.width).toBeLessThanOrEqual(width - 8);
    expect(right.x - (left.x + left.width)).toBeGreaterThanOrEqual(50);
    expect(title.y).toBeGreaterThan(0);
    expect(words.y + 80).toBeLessThanOrEqual(height);
  });
});
