/**
 * The `?screen=board&fixture=status-target` dev jump (`scenes/boot-dev-jump.ts`): Iron Man and Spider-Man against
 * Rhino, stopped on Repulsor Blast's (01031) "Deal 1 damage to an enemy" question with a tough Sandman and a stunned
 * Shocker, so the choice sheet's enemy tiles show the statuses the cards' faces never do (issue #1243).
 * `dev-status-target-game.test.ts` proves it.
 *
 * Played forward through the store with `SessionConfig.stack` and the engine's own example commands, never a state
 * edit. Round 1 both seats end their turns; Rhino's villain phase deals Iron Man Shocker and Spider-Man Sandman, who
 * enters play tough (Toughness). Round 2 Iron Man flips to hero form, plays Mockingbird and stuns Shocker with her
 * response, then plays Repulsor Blast. Neither minion has Guard, so the villain is a target too.
 */
import type { GameState, InstanceId } from "@mc/engine";
import type { SessionConfig } from "../engine/host.js";
import { codeOf, ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

const MOCKINGBIRD = "01083";
const REPULSOR_BLAST = "01031";
const SHOCKER = "01103";
const SANDMAN = "01102";

export const STATUS_TARGET_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-iron-man-aggression" }, { starterDeckId: "core-spider-man-justice" }],
  seed: 1,
  stack: {
    // Mockingbird and three resources to pay for her, Repulsor Blast and Haymaker to pay for it.
    players: { 0: ids(MOCKINGBIRD, "01088", "01089", "01090", REPULSOR_BLAST, "01087") },
    // Two boosts with no icons (Rhino schemes against each alter-ego), then one reveal per seat: Shocker for Iron Man,
    // Sandman for Spider-Man.
    encounter: ids("01104", "01104", SHOCKER, SANDMAN),
  },
};

/** The minion with card code `code` in play, if any. */
const minionOf = (game: GameState, code: string): InstanceId | undefined =>
  game.players.flatMap((seat) => seat.playArea).find((id) => codeOf(game, id) === code);

/** Shocker, whom Mockingbird stuns. */
export const shockerOf = (game: GameState): InstanceId | undefined => minionOf(game, SHOCKER);

/** Sandman, who enters play tough. */
export const sandmanOf = (game: GameState): InstanceId | undefined => minionOf(game, SANDMAN);

/** Pays for the card `code` in the active seat's hand with the fewest other hand cards that work. */
async function play(store: SessionStore, code: string): Promise<boolean> {
  const turn = store.state.legal?.actions;
  const game = store.state.game;
  if (turn?.kind !== "turn" || !game) return false;
  const entry = turn.legal.find(
    (candidate) => candidate.action.kind === "playCard" && codeOf(game, candidate.action.instanceId) === code,
  );
  if (!entry || entry.action.kind !== "playCard" || entry.example.type !== "playCard") return false;
  const seat = game.players.find((player) => player.playerId === store.state.legal?.playerId);
  const others = (seat?.hand ?? []).filter((id) => id !== (entry.action as { instanceId: string }).instanceId);
  for (let count = 0; count <= others.length; count++) {
    await store.dispatch({ ...entry.example, payment: others.slice(0, count).map((id) => ({ fromHand: id })) });
    if (!store.state.error) return true;
  }
  return false;
}

/** Answers Mockingbird's response: trigger it, and stun Shocker. */
async function stunShocker(store: SessionStore): Promise<void> {
  for (let guard = 0; guard < 6; guard++) {
    const actions = store.state.legal?.actions;
    const game = store.state.game;
    if (actions?.kind !== "choice" || !game) return;
    const { options } = actions.choice;
    const shocker = shockerOf(game);
    const pick =
      options.find((option) => "instanceId" in option.ref && option.ref.instanceId === shocker) ??
      options.find((option) => option.ref.kind === "ability") ??
      options.find((option) => /^yes|trigger|resolve/i.test(option.label)) ??
      options[0];
    if (!pick) return;
    await store.resolveChoice([pick.optionId]);
  }
}

/** Starts the game and plays it forward to Repulsor Blast's choose-an-enemy question. */
export async function startStatusTargetGame(store: SessionStore): Promise<void> {
  await store.start(STATUS_TARGET_CONFIG);
  for (let step = 0; step < 12; step++) {
    const turn = await nextTurn(store);
    const game = store.state.game;
    if (!turn || !game) return;
    const ironMan = game.players[0]!;
    if (game.round >= 2 && store.state.legal?.playerId === ironMan.playerId) break;
    const end = turn.legal.find((entry) => entry.action.kind === "endTurn");
    if (!end) return;
    await store.dispatch(end.example);
  }
  const turn = store.state.legal?.actions;
  const flip = turn?.kind === "turn" ? turn.legal.find((entry) => entry.action.kind === "changeForm") : undefined;
  if (flip) await store.dispatch(flip.example);
  if (!(await play(store, MOCKINGBIRD))) return;
  await stunShocker(store);
  await nextTurn(store);
  await play(store, REPULSOR_BLAST);
}

/**
 * The `?screen=board&fixture=status-attack` dev jump (issue #1277): the same game one step on, Repulsor Blast's damage
 * dealt to Rhino and Iron Man's turn open, so a basic attack's target picker offers the tough Sandman and the stunned
 * Shocker and its tiles show their statuses.
 */
export async function startStatusAttackGame(store: SessionStore): Promise<void> {
  await startStatusTargetGame(store);
  for (let guard = 0; guard < 6; guard++) {
    const actions = store.state.legal?.actions;
    const game = store.state.game;
    if (actions?.kind !== "choice" || !game) return;
    const rhino = game.villains[0]?.instanceId;
    const { options, minSelections } = actions.choice;
    const pick = options.find((option) => "instanceId" in option.ref && option.ref.instanceId === rhino);
    await store.resolveChoice(
      pick ? [pick.optionId] : options.slice(0, minSelections).map((option) => option.optionId),
    );
  }
}
