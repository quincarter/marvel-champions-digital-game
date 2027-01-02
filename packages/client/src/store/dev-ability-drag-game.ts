/**
 * The `?screen=board&fixture=ability-drag` dev jump (`scenes/boot-dev-jump.ts`): Iron Man's third turn against Rhino, in
 * hero form and ready, with Powered Gauntlets, Mark V Helmet and Rocket Boots on him and a Tac Team beside him. A Hydra
 * Mercenary engaged with him guards Rhino, and a Crowd Control side scheme holds the main scheme by its crisis icon. The
 * Genius in hand pays for Rocket Boots, which give him Aerial.
 *
 * Played forward through the store with `SessionConfig.stack` and the engine's own example commands, never a state edit.
 */
import type { SessionConfig } from "../engine/host.js";
import { codeOf, ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

export const TAC_TEAM = "01056";
export const MARK_V_HELMET = "01037";
export const POWERED_GAUNTLETS = "01038";
export const ROCKET_BOOTS = "01039";
export const HYDRA_MERCENARY = "01101";
export const CROWD_CONTROL = "01108";
const [ENERGY, GENIUS, STRENGTH] = ["01088", "01089", "01090"] as const;
const POWER_OF_AGGRESSION = "01055";
const REPULSOR_BLAST = "01031";
const SUPERSONIC_PUNCH = "01032";
const RELENTLESS_ASSAULT = "01053";
const CHASE_THEM_DOWN = "01052";
/** A boost card with no icons. */
const HARD_TO_KEEP_DOWN = "01104";

export const ABILITY_DRAG_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-iron-man-aggression" }],
  seed: 7,
  stack: {
    players: {
      0: ids(
        ...[TAC_TEAM, ENERGY, POWER_OF_AGGRESSION, POWERED_GAUNTLETS, STRENGTH, MARK_V_HELMET],
        ...[ROCKET_BOOTS, REPULSOR_BLAST, REPULSOR_BLAST, SUPERSONIC_PUNCH, RELENTLESS_ASSAULT],
        ...[GENIUS, CHASE_THEM_DOWN],
      ),
    },
    encounter: ids(HARD_TO_KEEP_DOWN, HYDRA_MERCENARY, HARD_TO_KEEP_DOWN, CROWD_CONTROL),
  },
};

async function play(store: SessionStore, code: string, payWith: readonly string[]): Promise<void> {
  const turn = await nextTurn(store);
  const game = store.state.game;
  if (!turn || !game) return;
  const hand = [...game.players[0]!.hand];
  for (const { action, example } of turn.legal) {
    if (action.kind !== "playCard" || example.type !== "playCard" || codeOf(game, action.instanceId) !== code) continue;
    const payment = payWith.map((paid) => ({ fromHand: hand.find((id) => codeOf(game, id) === paid)! }));
    await store.dispatch({ ...example, payment });
    return;
  }
}

async function take(store: SessionStore, kind: "endTurn" | "changeForm"): Promise<void> {
  const entry = (await nextTurn(store))?.legal.find(({ action }) => action.kind === kind);
  if (entry) await store.dispatch(entry.example);
}

export async function startAbilityDragGame(store: SessionStore): Promise<void> {
  await store.start(ABILITY_DRAG_CONFIG);
  await play(store, TAC_TEAM, [ENERGY, POWER_OF_AGGRESSION]);
  await play(store, POWERED_GAUNTLETS, [STRENGTH]);
  await take(store, "endTurn");
  await take(store, "changeForm");
  await play(store, MARK_V_HELMET, [REPULSOR_BLAST]);
  await play(store, ROCKET_BOOTS, [REPULSOR_BLAST]);
  await take(store, "endTurn");
  await nextTurn(store);
}

export const LAW_DIVISION = "01026";

/** Jennifer Walters' second turn with Superhuman Law Division in play, whose use costs a mental resource. */
export async function startLawDivisionGame(store: SessionStore): Promise<void> {
  await store.start({
    ...ABILITY_DRAG_CONFIG,
    players: [{ starterDeckId: "core-she-hulk-aggression" }],
    stack: { players: { 0: ids(LAW_DIVISION, STRENGTH, GENIUS) }, encounter: ids("01105", "01105") },
  });
  await play(store, LAW_DIVISION, [STRENGTH]);
  await take(store, "endTurn");
  await nextTurn(store);
}

export const ENERGY_CHANNEL = "01018";

/** Captain Marvel in hero form with Energy Channel, which has two Actions to use: charge it, or discard it to attack. */
export async function startTwoActionsGame(store: SessionStore): Promise<void> {
  await store.start({
    ...ABILITY_DRAG_CONFIG,
    players: [{ starterDeckId: "core-captain-marvel-leadership" }],
    stack: { players: { 0: ids(ENERGY_CHANNEL, ENERGY, GENIUS, STRENGTH) }, encounter: ids(HARD_TO_KEEP_DOWN) },
  });
  await play(store, ENERGY_CHANNEL, []);
  await take(store, "changeForm");
  await nextTurn(store);
}
