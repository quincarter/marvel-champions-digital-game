import { applyCommand, type Command, type GameState, type InstanceId } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { codeOf } from "../store/dev-game-steps.js";
import { startDeadpoolQaGame } from "../store/dev-qa-deadpool-game.js";
import { SessionStore } from "../store/session-store.js";
import type { BackOutTrailEntry } from "./back-out.js";
import { rpsVersusOf, versusLayout, versusWords } from "./rps-versus.js";
import { TABLE_SCENE_TIMING, tableSceneFrameAt } from "./table-scene.js";

const SEEN = { deps: gameDeps(), seesHand: () => true };
const [ENERGY, MENTAL, PHYSICAL, WILD] = ["44046", "44044", "44043", "44031"];

describe("Rock, Paper, Scissors as a versus scene (issue #1655)", () => {
  /** The table just before the use, with the card in play and ready, and the command that uses it. */
  let before: GameState;
  let command: Command;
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
          (entry) =>
            entry.type === type &&
            "cardInstanceId" in entry &&
            codeOf(store.state.game!, entry.cardInstanceId) === "44056",
        )!;
    };
    expect(await store.dispatch(example("playCard"))).toBe(true);
    before = store.state.game!;
    chosen = before.players[0]!.hand[0]!;
    discarded = before.players[0]!.deck[0]!;
    command = { ...example("useAbility"), costChoices: { pick: [chosen] } } as Command;
  }, 60_000);

  /** The use played by the engine with `mine` chosen from hand and `theirs` on top of the deck. */
  const used = (mine: string, theirs: string, change: (state: GameState) => GameState = (state) => state) => {
    const as = (id: InstanceId, cardId: string) => ({ ...before.instances[id]!, cardId: cardId as never });
    const start = change({
      ...before,
      instances: { ...before.instances, [chosen]: as(chosen, mine), [discarded]: as(discarded, theirs) },
    });
    const result = applyCommand(start, command, gameDeps());
    if (!result.ok) throw new Error(result.error.message);
    const entry = { command, events: result.events } as BackOutTrailEntry;
    return { entry, game: result.state, viewer: before.players[0]!.playerId };
  };

  test.each([
    [ENERGY!, MENTAL!, "win", "Energy beats Mental", /added to your hand/],
    [MENTAL!, ENERGY!, "lose", "Energy beats Mental", /stays in the discard pile/],
    [PHYSICAL!, WILD!, "lose", "Wild beats Physical", /stays in the discard pile/],
    [ENERGY!, ENERGY!, "tie", "No winner", /stays in the discard pile/],
  ])("%s against %s: %s, as the engine settled it", (mine, theirs, result, verdict, outcome) => {
    const { entry, game, viewer } = used(mine, theirs);
    const spot = rpsVersusOf([entry], game, SEEN)!;
    expect(spot).toMatchObject({ chosen, discarded, result, key: "versus:1" });
    expect(game.players[0]!.hand.includes(discarded)).toBe(result === "win");
    const words = versusWords(spot, game, viewer);
    expect(words.verdict).toBe(verdict);
    expect(words.outcome).toMatch(outcome);
    expect(versusWords(spot, game, null).outcome).not.toMatch(/your hand/);
  });

  test("the deck's last card: a win still wins, and a card not taken is shuffled into the new deck", () => {
    const lastCard = (state: GameState): GameState => ({
      ...state,
      players: state.players.map((player) => ({
        ...player,
        deck: [discarded],
        discard: [...player.discard, ...player.deck.slice(1)],
      })),
    });
    const win = used(ENERGY!, MENTAL!, lastCard);
    expect(win.game.players[0]!.hand).toContain(discarded);
    expect(rpsVersusOf([win.entry], win.game, SEEN)!.result).toBe("win");

    const tie = used(ENERGY!, ENERGY!, lastCard);
    expect(tie.game.players[0]!.deck).toContain(discarded);
    const { outcome } = versusWords(rpsVersusOf([tie.entry], tie.game, SEEN)!, tie.game, tie.viewer);
    expect(outcome).toMatch(/shuffled into the new deck/);
    expect(outcome).not.toMatch(/facedown/);
  });

  test("Haywire on the hero: the chosen card counts as energy, as the engine counts it", () => {
    const haywire = "haywire" as InstanceId;
    const attached = (state: GameState): GameState => {
      const hero = state.players[0]!.identity.instanceId;
      return {
        ...state,
        instances: {
          ...state.instances,
          [hero]: { ...state.instances[hero]!, attachments: [...state.instances[hero]!.attachments, haywire] },
          [haywire]: {
            ...state.instances[discarded]!,
            instanceId: haywire,
            cardId: "29038" as never,
            attachedTo: hero,
          },
        },
      };
    };
    // A mental card would tie with a mental one; as energy it beats it.
    const { entry, game } = used(MENTAL!, MENTAL!, attached);
    expect(game.players[0]!.hand).toContain(discarded);
    expect(rpsVersusOf([entry], game, SEEN)).toMatchObject({
      result: "win",
      why: { winner: "energy", loser: "mental" },
      pools: { chosen: { energy: 1, mental: 0 }, discarded: { mental: 1 } },
    });
  });

  test("a response answered in between: the scene plays when the use finishes, not before", () => {
    const { entry, game } = used(ENERGY!, MENTAL!);
    const cut = entry.events.findIndex((event) => event.type === "cardDiscardedFromDeck") + 1;
    const began = { ...entry, events: entry.events.slice(0, cut) };
    const answered = {
      command: { type: "resolveChoice", playerId: command.playerId, choiceId: "c", selectedOptionIds: [] },
      events: entry.events.slice(cut),
    } as unknown as BackOutTrailEntry;
    expect(rpsVersusOf([began], game, SEEN)).toBeNull();
    expect(rpsVersusOf([began, answered], game, SEEN)).toMatchObject({ result: "win", chosen, discarded });
  });

  test("a card another ability took from the discard pile is not said to stay there", () => {
    const { entry, game, viewer } = used(MENTAL!, ENERGY!);
    const taken: GameState = {
      ...game,
      players: game.players.map((player) => ({ ...player, discard: player.discard.filter((id) => id !== discarded) })),
    };
    const spot = rpsVersusOf([entry], taken, SEEN)!;
    expect(spot.result).toBe("lose");
    expect(versusWords(spot, taken, viewer).outcome).toMatch(/leaves the discard pile/);
  });

  test("every pairing wins, or not, as the card's own script has it", () => {
    for (const mine of [ENERGY!, MENTAL!, PHYSICAL!, WILD!])
      for (const theirs of [ENERGY!, MENTAL!, PHYSICAL!, WILD!]) {
        const { entry, game } = used(mine, theirs);
        const won = game.players[0]!.hand.includes(discarded);
        expect(rpsVersusOf([entry], game, SEEN)!.result === "win", `${mine} against ${theirs}`).toBe(won);
      }
  });

  test("the deck's last card, taken out of the new deck by a response, is not said to be shuffled into it", () => {
    const lastCard = (state: GameState): GameState => ({
      ...state,
      players: state.players.map((player) => ({ ...player, deck: [discarded] })),
    });
    const { entry, game, viewer } = used(ENERGY!, ENERGY!, lastCard);
    // Skrull Business (56056) tucks it under itself.
    const tucked: GameState = {
      ...game,
      players: game.players.map((player) => ({ ...player, deck: player.deck.filter((id) => id !== discarded) })),
    };
    expect(tucked.players[0]!.deck.length).toBeLessThan(game.players[0]!.deck.length);
    expect(versusWords(rpsVersusOf([entry], tucked, SEEN)!, tucked, viewer).outcome).toMatch(/leaves the discard pile/);
  });

  test("a win whose card a response took first still names its winner, and says the card left", () => {
    const { entry, game, viewer } = used(PHYSICAL!, ENERGY!);
    // White Fox (40057) is put into play from the discard pile, so the win finds nothing to add to the hand.
    const events = entry.events.filter((event) => !(event.type === "cardMoved" && event.instanceId === discarded));
    const taken: GameState = {
      ...game,
      players: game.players.map((player) => ({ ...player, hand: player.hand.filter((id) => id !== discarded) })),
    };
    const spot = rpsVersusOf([{ ...entry, events }], taken, SEEN)!;
    const words = versusWords(spot, taken, viewer);
    expect(words.verdict).toBe("Physical beats Energy");
    expect(words.outcome).toMatch(/leaves the discard pile/);
  });

  test("no scene for another command, or a use still being resolved", () => {
    const { entry, game } = used(ENERGY!, MENTAL!);
    expect(rpsVersusOf([{ ...entry, command: { ...command, type: "endTurn" } as never }], game, SEEN)).toBeNull();
    const open = entry.events.filter((event) => event.type !== "abilityResolved");
    expect(rpsVersusOf([{ ...entry, events: open }], game, SEEN)).toBeNull();
  });

  test("another player's hidden hand: nothing in the scene names the card picked or its resource", () => {
    const hidden = (mine: string, theirs: string) => {
      const { entry, game, viewer } = used(mine, theirs);
      const seesHand = (player: string): boolean => player !== viewer;
      return { spot: rpsVersusOf([entry], game, { deps: gameDeps(), seesHand })!, game };
    };
    const won = hidden(ENERGY!, MENTAL!);
    expect(won.spot).toMatchObject({ chosen: null, why: null, pools: { chosen: null }, discarded, result: "win" });
    expect(versusWords(won.spot, won.game, null).verdict).toBe("The card from hand wins");
    // A loss and a tie against the same open card read alike: the difference would name the hidden card's resource.
    const [lost, tied] = [hidden(PHYSICAL!, MENTAL!), hidden(MENTAL!, MENTAL!)];
    expect(lost.spot).toEqual(tied.spot);
    expect(versusWords(lost.spot, lost.game, null)).toEqual(versusWords(tied.spot, tied.game, null));
  });

  test("the winner shows once the cards have met; reduced motion holds the settled scene", () => {
    expect(tableSceneFrameAt(0, TABLE_SCENE_TIMING, false)).toMatchObject({ arrive: 0, verdict: 0, alpha: 1 });
    expect(tableSceneFrameAt(2000, TABLE_SCENE_TIMING, false)).toEqual({ arrive: 1, land: 1, verdict: 1, alpha: 1 });
    expect(tableSceneFrameAt(TABLE_SCENE_TIMING.endMs!, TABLE_SCENE_TIMING, false).alpha).toBe(0);
    expect(tableSceneFrameAt(99_999, { endMs: null }, false).alpha).toBe(1);
    expect(tableSceneFrameAt(0, TABLE_SCENE_TIMING, true)).toEqual(tableSceneFrameAt(4499, TABLE_SCENE_TIMING, true));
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
