/**
 * The `?screen=board&fixture=retaliate-ally` and `&fixture=sidearm-attack` dev jumps (`scenes/boot-dev-jump.ts`): the
 * combat reminders of #1424. `dev-combat-reminders-game.test.ts` proves both.
 *
 * - retaliate-ally: the attackers game (Captain Marvel against Rhino, three ready allies) with a Whiplash (Retaliate 1,
 *   HP 4) engaged with her, put there by state surgery as the Horsemen fixture puts Golden Horse on a Horseman, so an
 *   ally's basic attack on him is warned of his Retaliate.
 * - sidearm-attack: played forward through the store with `SessionConfig.stack` and the engine's own example commands,
 *   never a state edit. Winter Soldier with S.H.I.E.L.D. Sidearm (54020) on his identity, in hero form against Rhino
 *   with a Shocker engaged, attacking Shocker: the Sidearm's interrupt asks "which enemy takes 1 damage" with the
 *   attacked Shocker on offer.
 */
import type { GameState, InstanceId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import type { SessionConfig } from "../engine/host.js";
import { appSession, useDevHost } from "../session.js";
import { startAttackersGame } from "./dev-attackers-game.js";
import { codeOf, ids, nextTurn, type Turn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

export const WHIPLASH = "01172";
export const SIDEARM = "54020";
export const SHOCKER = "01103";

/** `game` with a Whiplash put into play engaged with the first seat (test surgery: no reveal, no When Revealed). */
export function withWhiplash(game: GameState, slot = "whiplash"): GameState {
  const id = slot as InstanceId;
  const seat = game.players[0]!;
  const instance = {
    instanceId: id,
    cardId: WHIPLASH,
    ownerId: null,
    controllerId: null,
    home: { kind: "playArea", playerId: seat.playerId },
    faceup: true,
    exhausted: false,
    damage: 0,
    threat: 0,
    statuses: { stunned: 0, confused: 0, tough: 0 },
    counters: {},
    attachedTo: null,
    attachments: [],
    boostCards: [],
    tucked: [],
    facedownAs: null,
    engagedWith: seat.playerId,
    flipped: false,
  } as never;
  return {
    ...game,
    players: game.players.map((player, index) =>
      index === 0 ? { ...player, playArea: [...player.playArea, id] } : player,
    ),
    instances: { ...game.instances, [id]: instance },
  };
}

/** The `retaliate-ally` fixture: the attackers game, then Whiplash engaged, played on by a `DevStateHost`. */
export async function startRetaliateAllyGame(): Promise<void> {
  const store = appSession().store;
  await startAttackersGame(store);
  const game = store.state.game;
  const config = store.state.config;
  if (!game || !config) throw new Error("the attackers game did not start");
  useDevHost(new DevStateHost(withWhiplash(game), POOL_DEPS));
  await appSession().store.start(config);
}

/** Pays for the card `code` in hand with the fewest other hand cards that work. */
async function playCard(store: SessionStore, turn: Turn, game: GameState, code: string): Promise<boolean> {
  const entry = turn.legal.find(
    (candidate) => candidate.action.kind === "playCard" && codeOf(game, candidate.action.instanceId) === code,
  );
  if (!entry || entry.action.kind !== "playCard" || entry.example.type !== "playCard") return false;
  const played = entry.action.instanceId;
  const others = game.players[0]!.hand.filter((id) => id !== played);
  for (let count = 0; count <= others.length; count++) {
    await store.dispatch({ ...entry.example, payment: others.slice(0, count).map((id) => ({ fromHand: id })) });
    if (!store.state.error) return true;
  }
  return false;
}

export const SIDEARM_ATTACK_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "winter-aggression" }],
  seed: 1,
  stack: {
    // The Sidearm and a card to pay its 1 resource.
    players: { 0: ids(SIDEARM, "54024", "54025", "54026") },
    // Rhino's boost card for his round 1 scheme, then the card dealt to the player: a Shocker.
    encounter: ids("01104", SHOCKER),
  },
};

/** The Sidearm instance on the player's identity or in play, if any. */
export const sidearmOf = (game: GameState) =>
  Object.values(game.instances).find((instance) => instance.cardId === SIDEARM && instance.attachedTo)?.instanceId;

/**
 * Starts the game, plays the Sidearm onto Winter Soldier, ends the turn so a Shocker comes in, flips to hero form and
 * attacks Shocker: stops on the Sidearm's choose-an-enemy question. True when it got there.
 */
export async function startSidearmAttackGame(store: SessionStore): Promise<boolean> {
  await store.start(SIDEARM_ATTACK_CONFIG);
  for (let step = 0; step < 8; step++) {
    const turn = await nextTurn(store);
    const game = store.state.game;
    if (!turn || !game) return false;
    const shocker = Object.values(game.instances).find(
      (instance) => instance.cardId === SHOCKER && instance.engagedWith !== null && instance.engagedWith !== undefined,
    )?.instanceId;
    if (!sidearmOf(game)) {
      if (await playCard(store, turn, game, SIDEARM)) continue;
    } else if (shocker) {
      const flip = turn.legal.find((entry) => entry.action.kind === "changeForm");
      if (flip) {
        await store.dispatch(flip.example);
        continue;
      }
      const attack = turn.legal.find(
        (entry) =>
          entry.action.kind === "basicAttack" && entry.action.instanceId === game.players[0]!.identity.instanceId,
      );
      // The browser's host lists a basic attack with only its first target until the fill lands (`#fillPendingTargets`,
      // #1365), Rhino here: the engine still takes the attack on the engaged Shocker, so the target is not looked up.
      if (!attack || attack.example.type !== "basicAttack") return false;
      await store.dispatch({ ...attack.example, targetInstanceId: shocker });
      return await takeSidearm(store);
    }
    const end = turn.legal.find((entry) => entry.action.kind === "endTurn");
    if (!end) return false;
    await store.dispatch(end.example);
  }
  return false;
}

/** Answers the attack's interrupt window by taking the Sidearm, until its choose-an-enemy question is open. */
async function takeSidearm(store: SessionStore): Promise<boolean> {
  for (let guard = 0; guard < 6; guard++) {
    const actions = store.state.legal?.actions;
    if (actions?.kind !== "choice") return false;
    const { choice } = actions;
    if (choice.prompt.kind === "chooseTarget") return true;
    const pick =
      choice.options.find(
        (option) => option.ref.kind === "ability" && /sidearm/i.test(option.optionId + option.label),
      ) ??
      choice.options.find((option) => option.ref.kind === "ability") ??
      choice.options.slice(0, choice.minSelections)[0];
    await store.resolveChoice(pick ? [pick.optionId] : []);
  }
  return false;
}
