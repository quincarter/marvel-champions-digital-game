/** Issue #1655: In Harm's Way (60050) states "Deal X damage" and "Remove X threat" as its targets are picked. */

import { afterEach, describe, expect, test } from "vitest";
import { action, attacksDealAdditionalDamageUntil, coreScenario, query, WAVE11_DEPS, YOUR_IDENTITY } from "@mc/cards";
import { firstLegal, patchInstance, settle, withForm } from "@mc/cards/testing";
import { abilityId, PLAYABLE_CARDS } from "@mc/content";
import {
  applyCommand,
  characterProfile,
  createGame,
  legalActions,
  type EngineDeps,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { pendingAmountNoteOf } from "./pending-amount-note.js";

const DEPS = WAVE11_DEPS;

/** Captain Marvel's Rechannel replaced, for this test only, by a free "attacks deal 1 additional damage". */
const RECHANNEL = abilityId("01010a.rechannel");
const BOOSTED: EngineDeps = {
  ...DEPS,
  abilities: {
    ...DEPS.abilities,
    [RECHANNEL]: action(
      attacksDealAdditionalDamageUntil(1, { target: query("enemy"), attacker: YOUR_IDENTITY }, "endOfPhase"),
    ),
  },
};

/** The starter deck's hero in hero form with In Harm's Way and three Energy in hand, and threat on the scheme. */
function setUp(
  starterDeckId = "core-black-panther-protection",
  card = "60050",
): { state: GameState; event: InstanceId } {
  const config = coreScenario("rhino", {
    players: [{ starterDeckId }],
    seed: 1,
    difficulty: "standard",
    modularSetIds: [],
    cardPool: PLAYABLE_CARDS,
  } as never);
  const created = createGame(config, DEPS);
  if (!created.ok) throw new Error(created.error.message);
  const opened = settle(created.state, firstLegal, (s) => s.step.phase === "player", DEPS);
  let state = withForm(opened, { heroForm: 0 });
  const player = state.players[0]!;
  const [event, ...energy] = player.deck.slice(0, 4) as InstanceId[];
  state = patchInstance(state, event!, { cardId: card as never });
  for (const id of energy) state = patchInstance(state, id, { cardId: "01088" as never });
  state = patchInstance(state, state.mainScheme.instanceId, { threat: 6 });
  state = {
    ...state,
    players: [{ ...player, hand: [event!, ...energy], deck: player.deck.slice(4) }],
  };
  return { state, event: event! };
}

/** The game at the pick of `slot`, having played the event. */
function atPick(state: GameState, event: InstanceId, slot: string, deps: EngineDeps = DEPS): GameState {
  const playerId = state.players[0]!.playerId;
  const actions = legalActions(state, playerId, deps);
  if (actions.kind !== "turn") throw new Error("expected a turn");
  const play = actions.legal.find((e) => e.action.kind === "playCard" && e.action.instanceId === event);
  if (!play) throw new Error("In Harm's Way is not playable");
  const played = applyCommand(state, play.example, deps);
  if (!played.ok) throw new Error(played.error.message);
  const picking = (s: GameState) =>
    s.pendingChoice?.prompt.kind === "chooseTarget" && s.pendingChoice.prompt.slot === slot;
  return settle(played.state, firstLegal, picking, deps);
}

const noteOf = (state: GameState) => pendingAmountNoteOf(state, state.pendingChoice!, DEPS);

afterEach(useEnglish);

describe("pendingAmountNoteOf, In Harm's Way", () => {
  test("the enemy pick says the damage and the scheme pick the threat, X = DEF", () => {
    const { state, event } = setUp();
    expect(characterProfile(state, state.players[0]!.identity.instanceId, DEPS)!.def).toBe(2);
    const enemy = atPick(state, event, "enemy");
    expect(noteOf(enemy)).toBe("Deal 2 damage");
    const scheme = atPick(state, event, "scheme");
    expect(noteOf(scheme)).toBe("Remove 2 threat");
    useSpanish();
    expect(noteOf(enemy)).toBe("Inflige 2 de daño");
    expect(noteOf(scheme)).toBe("Retira 2 de amenaza");
  });

  test("additional damage is in the stated amount, and is what the pick is then dealt (Captain Marvel, DEF 1)", () => {
    const { state, event } = setUp("core-captain-marvel-leadership");
    const used = applyCommand(
      state,
      {
        type: "useAbility",
        playerId: state.players[0]!.playerId,
        cardInstanceId: state.players[0]!.identity.instanceId,
        abilityId: RECHANNEL,
        payment: [],
      } as never,
      BOOSTED,
    );
    if (!used.ok) throw new Error(used.error.message);
    const enemy = atPick(used.state, event, "enemy", BOOSTED);
    expect(pendingAmountNoteOf(enemy, enemy.pendingChoice!, BOOSTED)).toBe("Deal 2 damage");
    const scheme = atPick(used.state, event, "scheme", BOOSTED);
    expect(pendingAmountNoteOf(scheme, scheme.pendingChoice!, BOOSTED)).toBe("Remove 1 threat");
    const villain = scheme.villains[0]!.instanceId;
    expect(scheme.instances[villain]!.damage - enemy.instances[villain]!.damage).toBe(2);
  });

  test("an (attack) ability written as damage states the additional damage before its attack begins (Clobber)", () => {
    const { state, event } = setUp("core-captain-marvel-leadership", "18012");
    const used = applyCommand(
      state,
      {
        type: "useAbility",
        playerId: state.players[0]!.playerId,
        cardInstanceId: state.players[0]!.identity.instanceId,
        abilityId: RECHANNEL,
        payment: [],
      } as never,
      BOOSTED,
    );
    if (!used.ok) throw new Error(used.error.message);
    const statedThenDealt = (from: GameState, deps: EngineDeps) => {
      const picking = (s: GameState) => s.pendingChoice?.prompt.kind === "chooseTarget";
      const playerId = from.players[0]!.playerId;
      const actions = legalActions(from, playerId, deps);
      if (actions.kind !== "turn") throw new Error("expected a turn");
      const play = actions.legal.find((e) => e.action.kind === "playCard" && e.action.instanceId === event)!;
      const played = applyCommand(from, play.example, deps);
      if (!played.ok) throw new Error(played.error.message);
      const pick = settle(played.state, firstLegal, picking, deps);
      const after = settle(pick, firstLegal, (s) => s.pendingChoice === null, deps);
      const villain = pick.villains[0]!.instanceId;
      return [
        pendingAmountNoteOf(pick, pick.pendingChoice!, deps),
        after.instances[villain]!.damage - pick.instances[villain]!.damage,
      ];
    };
    expect(statedThenDealt(state, DEPS)).toEqual(["Deal 3 damage", 3]);
    expect(statedThenDealt(used.state, BOOSTED)).toEqual(["Deal 4 damage", 4]);
  });

  test("nothing for a choice that is no longer the open one", () => {
    const { state, event } = setUp();
    const enemy = atPick(state, event, "enemy");
    expect(pendingAmountNoteOf(atPick(state, event, "scheme"), enemy.pendingChoice!, DEPS)).toBeNull();
  });
});
