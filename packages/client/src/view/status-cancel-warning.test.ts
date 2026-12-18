/**
 * The "<hero> is stunned" warning before a labelled play a status card cancels (issue #1589), against a real Core Set
 * game (Rhino, solo Spider-Man) with status cards set on the identity. That the engine cancels such a play whole is the
 * engine's own tests' business (`labelCancels`).
 */
import { beforeAll, describe, expect, test } from "vitest";
import {
  abilityRefsOf,
  type AbilityLabel,
  cardOf,
  getPlayer,
  type Command,
  type GameState,
  type InstanceId,
  type PlayerId,
} from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { statusCancelWarningOf } from "./status-cancel-warning.js";

let base: GameState;
let me: PlayerId;

beforeAll(async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 4,
  });
  for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions as {
      choice: { options: readonly { optionId: string }[]; minSelections: number };
    };
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
  base = store.state.game!;
  me = store.state.perspectiveId!;
});

function identityOf(state: GameState): InstanceId {
  return getPlayer(state, me)!.identity.instanceId;
}

/** `state` with `count` of `status` on the player's identity. */
function withStatus(state: GameState, status: "stunned" | "confused", count = 1): GameState {
  const id = identityOf(state);
  const instance = state.instances[id]!;
  return {
    ...state,
    instances: { ...state.instances, [id]: { ...instance, statuses: { ...instance.statuses, [status]: count } } },
  };
}

const labelled = (state: GameState, id: InstanceId, label: AbilityLabel): boolean =>
  abilityRefsOf(cardOf(state, id)!).some((ref) => POOL_DEPS.abilities[ref.id]?.label?.includes(label));

/** A `playCard` for the first event of the player's hand or deck carrying `label`, moved into the hand. */
function playOf(state: GameState, label: AbilityLabel): { state: GameState; command: Command } {
  const player = getPlayer(state, me)!;
  const card = [...player.hand, ...player.deck].find(
    (id) => cardOf(state, id)?.type === "event" && labelled(state, id, label),
  );
  if (!card) throw new Error(`no ${label} event in the deck`);
  const moved: GameState = {
    ...state,
    players: state.players.map((p) =>
      p.playerId === me
        ? { ...p, hand: [...p.hand.filter((id) => id !== card), card], deck: p.deck.filter((id) => id !== card) }
        : p,
    ),
  };
  return {
    state: moved,
    command: { type: "playCard", playerId: me, cardInstanceId: card, payment: [], attachToInstanceId: null },
  };
}

describe("statusCancelWarningOf", () => {
  test("warns a stunned hero before an ATTACK event, naming the hero and the card", () => {
    const { state, command } = playOf(withStatus(base, "stunned"), "attack");
    const warning = statusCancelWarningOf(state, POOL_DEPS, command);
    expect(warning?.status).toBe("stunned");
    expect(warning?.title).toBe(`${warning?.characterName} is stunned`);
    expect(warning?.sentence).toContain(`${warning?.cardName} would still be played and paid for`);
  });

  test("is quiet for an ATTACK event without a stunned card", () => {
    const { state, command } = playOf(base, "attack");
    expect(statusCancelWarningOf(state, POOL_DEPS, command)).toBeNull();
  });

  test("a confused hero is warned before a THWART event, not before an ATTACK event", () => {
    const thwart = playOf(withStatus(base, "confused"), "thwart");
    expect(statusCancelWarningOf(thwart.state, POOL_DEPS, thwart.command)?.status).toBe("confused");
    const attack = playOf(withStatus(base, "confused"), "attack");
    expect(statusCancelWarningOf(attack.state, POOL_DEPS, attack.command)).toBeNull();
  });

  test("a stunned hero is not warned before an unlabelled event", () => {
    const player = getPlayer(base, me)!;
    const card = [...player.hand, ...player.deck].find(
      (id) =>
        cardOf(base, id)?.type === "event" &&
        abilityRefsOf(cardOf(base, id)!).every((ref) => !POOL_DEPS.abilities[ref.id]?.label?.length),
    );
    if (!card) throw new Error("no unlabelled event in the deck");
    const command: Command = {
      type: "playCard",
      playerId: me,
      cardInstanceId: card,
      payment: [],
      attachToInstanceId: null,
    };
    expect(statusCancelWarningOf(withStatus(base, "stunned"), POOL_DEPS, command)).toBeNull();
  });

  test("is quiet for commands that are not plays or ability uses", () => {
    const command: Command = { type: "endTurn", playerId: me };
    expect(statusCancelWarningOf(withStatus(base, "stunned"), POOL_DEPS, command)).toBeNull();
  });
});
