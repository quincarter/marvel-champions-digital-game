/** The recap and the live panel over games played on the engine, for what hand-made events could get wrong. */
import { describe, expect, test } from "vitest";
import { applyCommand, type Command, type GameState, type InstanceId } from "@mc/engine";
import { firstLegal, patchInstance, settle } from "@mc/cards/testing";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { activationHeadline } from "./villain-breakdown.js";
import { recapListOf, recapListWordsOf } from "./villain-recap-list.js";
import { villainRecapOf } from "./villain-recap.js";
import { appendWalkthrough, emptyWalkthrough } from "./villain-walkthrough.js";

async function gameOf(scenarioId: string, starterDeckId: string): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({ scenarioId, difficulty: "standard", players: [{ starterDeckId }], seed: 1 });
  return settle(store.state.game!, firstLegal, (state) => state.step.phase === "player", POOL_DEPS);
}

const cardAs = (state: GameState, id: InstanceId, code: string): GameState =>
  patchInstance(state, id, { cardId: code as GameState["instances"][InstanceId]["cardId"] });

/** Ends the turn and plays the villain phase, taking an offered ability named in `uses`: each pause, and the recap. */
function villainPhase(before: GameState, uses: string) {
  const me = before.players[0]!.playerId;
  let state = before;
  let walkthrough = emptyWalkthrough(1);
  let command: Command = { type: "endTurn", playerId: me };
  const pauses: { readonly offers: string; readonly shown: string | null }[] = [];
  for (let n = 0; n < 40 && !walkthrough.complete; n++) {
    const result = applyCommand(state, command, POOL_DEPS);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
    walkthrough = appendWalkthrough(walkthrough, result.events, state, me, POOL_DEPS);
    const choice = state.pendingChoice;
    if (!choice) break;
    const { activation } = walkthrough;
    const offers = choice.options.map((option) => option.optionId).join(" ");
    pauses.push({ offers, shown: activation && activationHeadline(activation, state, me) });
    const used = choice.options.find((option) => option.optionId.includes(uses));
    command = {
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: used
        ? [used.optionId]
        : choice.prompt.kind === "declareDefender"
          ? ["decline"]
          : firstLegal(state),
    };
  }
  const recap = villainRecapOf(walkthrough, before, state, me, POOL_DEPS);
  return { pauses, recap, texts: recapListOf(recap, recapListWordsOf(state, me)).lines.map((line) => line.text) };
}

describe("a minion revealed by another card's ability (Planetary Invasion, 16057)", () => {
  test("its attack is not up before the responses that reveal still holds (Hawkeye, 01066)", async () => {
    let game = await gameOf("rhino", "core-spider-man-justice");
    const player = game.players[0]!;
    const hawkeye = player.deck.at(-1)!;
    // Rhino's boost card, the card dealt, and the minion that card finds: Vulture, who has quickstrike.
    const top = Object.values(game.encounterDecks)[0]!.deck;
    for (const [n, code] of ["01186", "16057", "01167"].entries()) game = cardAs(game, top[n]!, code);
    game = patchInstance(cardAs(game, hawkeye, "01066"), hawkeye, {
      faceup: true,
      controllerId: player.playerId,
      counters: { arrow: 4 },
    });
    const identity = { ...player.identity, form: "hero" as const };
    const deck = player.deck.filter((id) => id !== hawkeye);
    game = { ...game, players: [{ ...player, identity, deck, playArea: [...player.playArea, hawkeye] }] };

    const { pauses, texts } = villainPhase(game, "01066.hawkeye-response");
    const asked = pauses.findIndex((pause) => pause.offers.includes("01066.hawkeye-response"));
    expect(pauses[asked]).toMatchObject({ shown: null });
    expect(pauses.slice(asked + 1).map((pause) => pause.shown)).toContain("Vulture attacks You");
    const arrow = texts.findIndex((text) => text.includes("arrow"));
    expect(arrow).toBeGreaterThan(-1);
    expect(texts.findIndex((text) => text.startsWith("Vulture hit"))).toBeGreaterThan(arrow);
  });
});

describe("an activation that did not happen", () => {
  test("a stunned villain Colossus flips to hero form against (Armor Up, 32010) did not attack", async () => {
    let game = await gameOf("rhino", "colossus-protection");
    const villain = game.activeVillainId!;
    const { statuses } = game.instances[villain]!;
    // Its last card in hand: the first ones go at the end of the turn.
    game = cardAs(game, game.players[0]!.hand.at(-1)!, "32010");
    game = patchInstance(game, villain, { statuses: { ...statuses, stunned: 1 } });
    const { texts } = villainPhase(game, "32010");
    expect(texts).toContain("Rhino was stunned and did not attack you");
    expect(texts.join(" ")).not.toContain("schemes");
  });

  test("Norman Osborn did not attack where a card could have answered him activating (Web Binding, 27006)", async () => {
    for (const code of ["27006", "01088"]) {
      let game = await gameOf("risky-business", "core-spider-man-justice");
      const player = game.players[0]!;
      const hand = player.hand.slice(0, 3);
      for (const [n, card] of [code, "01089", "01089"].entries()) game = cardAs(game, hand[n]!, card);
      const identity = { ...player.identity, form: "hero" as const };
      game = { ...game, players: [{ ...player, identity, hand }] };
      const { pauses, texts } = villainPhase(game, "decline");
      expect(pauses.some((pause) => pause.offers.includes("27006"))).toBe(code === "27006");
      expect(texts).toContain("Norman Osborn did not attack you");
    }
  });

  test("Shifting Corridors (65037), whose own text takes the activation's place, did not scheme", async () => {
    const { recap, texts } = villainPhase(await gameOf("shadow-labyrinth", "core-spider-man-justice"), "none");
    const row = recap.columns[1]!.entries.find((entry) => entry.outcome?.kind === "cancelled");
    expect(row?.headline).toBe("Shifting Corridors did not scheme");
    expect(texts).toContain("Shifting Corridors did not scheme");
  });
});
