import { describe, expect, test } from "vitest";
import type { GameState, InstanceId, PendingChoice, PlayerId } from "@mc/engine";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import {
  foundConfirmLabelOf,
  foundEnough,
  foundLinesOf,
  foundOrderTagsOf,
  foundQuestionOf,
  foundStaysOf,
} from "../view/found-cards.js";
import { knownActionWords } from "../view/choice-confirm-words.js";
import { lookAtGateOf } from "../view/look-at-choice.js";
import { seatFormName } from "../view/names.js";
import { startDeckPick, type DeckPick } from "./dev-deck-pick-game.js";
import { SessionStore } from "./session-store.js";

async function asked(which: DeckPick): Promise<{ game: GameState; choice: PendingChoice }> {
  const store = new SessionStore(new LocalEngineHost());
  await startDeckPick(store, which);
  const game = store.state.game!;
  return { game, choice: game.pendingChoice! };
}
const questionOf = ({ game, choice }: { game: GameState; choice: PendingChoice }, picked: string[] = []) =>
  foundQuestionOf(game, choice, picked, gameDeps());

describe("cards found in a deck, in real games", () => {
  test("Futurist's three cards come facedown off the player's own deck, and one must be picked", async () => {
    const at = await asked("few");
    const first = at.choice.options[0]!.optionId;
    const found = questionOf(at, [first])!;
    expect(found.cards.map(({ instanceId }) => instanceId)).toEqual(at.game.players[0]!.deck.slice(0, 3));
    expect(found.cards.every(({ pile, facedown }) => pile.kind === "deck" && facedown)).toBe(true);
    expect([...found.picked].map((id) => found.optionIds.get(id))).toEqual([first]);
    expect(foundEnough(at.choice, 0)).toBe(false);
    expect(foundEnough(at.choice, 1)).toBe(true);
    expect(lookAtGateOf(at.game, at.choice)).toBeNull();
  }, 120_000);

  test("only the cards the next question asks about in their pile wait on the table", async () => {
    const { game, choice } = await asked("few");
    const { cards } = questionOf({ game, choice })!;
    expect(foundStaysOf(game, null, cards, gameDeps())).toEqual([]);
    expect(foundStaysOf(game, choice, cards, gameDeps())).toEqual(cards);
    // Taken into the hand and asked about there (Training Regimen's discard), it goes to the hand first.
    const [me, ...rest] = game.players;
    const [taken, ...deck] = me!.deck;
    const after = { ...game, players: [{ ...me!, deck, hand: [...me!.hand, taken!] }, ...rest] };
    expect(foundStaysOf(after, choice, cards, gameDeps())).toEqual(cards.filter((card) => card.instanceId !== taken));
  }, 120_000);

  test("Heimdall's pick says that it discards, and Futurist's does not", async () => {
    const words = async (which: DeckPick) => {
      const { game, choice } = await asked(which);
      const discards = knownActionWords(game, choice, gameDeps());
      return [discards, foundConfirmLabelOf(choice, 1, discards !== null)];
    };
    expect(await words("discard")).toEqual(["Pick 1 card to discard", "Discard 1"]);
    expect(await words("few")).toEqual([null, "Pick 1"]);
  }, 120_000);

  test("with a second seat at the screen they are for one player's eyes", async () => {
    const at = await asked("covered");
    expect(questionOf(at)?.cards).toHaveLength(3);
    expect(lookAtGateOf(at.game, at.choice)).not.toBeNull();
  }, 120_000);

  test("with a second seat Shuri's search is for one player's eyes too", async () => {
    const at = await asked("covered-many");
    expect(questionOf(at)!.cards.length).toBeGreaterThan(6);
    expect(lookAtGateOf(at.game, at.choice)).not.toBeNull();
  }, 120_000);

  test("Shuri offers every upgrade of the deck, each once", async () => {
    const at = await asked("many");
    const found = questionOf(at)!;
    expect(found.cards.length).toBeGreaterThan(6);
    expect(new Set(found.cards.map(({ instanceId }) => instanceId)).size).toBe(found.cards.length);
  }, 120_000);

  test("Falcon's look has nothing to pick and is answered with Done", async () => {
    const at = await asked("look");
    const found = questionOf(at)!;
    expect(found.cards.every(({ pile }) => pile.kind === "encounterDeck")).toBe(true);
    expect(foundConfirmLabelOf(at.choice, 0)).toBe("Done");
    expect(foundEnough(at.choice, 0)).toBe(true);
  }, 120_000);

  test("where the order is the answer, each pick wears its place and the panel says so", async () => {
    const at = await asked("order");
    const { choice } = at;
    const [one, two] = choice.options.map(({ optionId }) => optionId);
    const found = foundQuestionOf(at.game, choice, [two!, one!], gameDeps())!;
    const tags = foundOrderTagsOf(choice, found, [two!, one!]);
    expect([...tags].map(([id, tag]) => [found.optionIds.get(id), tag])).toEqual(
      expect.arrayContaining([
        [two, "1"],
        [one, "2"],
      ]),
    );
    expect(foundLinesOf(at.game, choice, []).length).toBeGreaterThan(1);
  }, 120_000);

  test("a card of any place is asked for so; another team's question, and one of two things one card does, are not", async () => {
    const at = await asked("few");
    const [me] = at.game.players;
    const option = at.choice.options[0]!;
    const of = (id: InstanceId, optionId = "a") =>
      ({ ...option, optionId, ref: { kind: "card", instanceId: id } }) as const;
    const offers = (...options: PendingChoice["options"]) => ({ ...at, choice: { ...at.choice, options } });
    const mixed = questionOf(offers(of(me!.hand[0]!), of(at.game.villains[0]!.instanceId, "b")))!;
    expect(mixed.cards.map(({ facedown }) => facedown)).toEqual([false, false]);
    expect(mixed.cards.map(({ place }) => place === undefined)).toEqual([true, false]);
    expect(questionOf(offers(of(me!.hand[0]!), of(me!.hand[0]!, "b")))).toBeNull();
    expect(questionOf({ ...at, choice: { ...at.choice, authority: "enemyTeam" } as PendingChoice })).toBeNull();
  }, 120_000);

  test("another player's cards say whose they are", async () => {
    const at = await asked("few");
    const [id] = at.game.players[0]!.deck;
    const option = { ...at.choice.options[0]!, ref: { kind: "card" as const, instanceId: id! } };
    const choice = { ...at.choice, playerId: "someone" as PlayerId, options: [option] };
    const [card] = questionOf({ ...at, choice })!.cards;
    expect(card!.place?.near).toBe(at.game.players[0]!.identity.instanceId);
    expect(card!.place?.caption).toEqual([seatFormName(at.game, at.game.players[0]!.playerId)]);
  }, 120_000);
});
