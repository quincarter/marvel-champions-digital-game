/**
 * The `?screen=villain-card-attack` dev jump (`scenes/boot-dev-jump.ts`, issue #1342): a real solo Spider-Man game
 * against Rhino with Masters of Evil, in hero form, whose first villain phase turns up a boost card with a Boost
 * ability (Tiger Shark: "Give the villain a tough status card") on Rhino's attack, then reveals Stampede, a treachery
 * that makes Rhino attack and stuns whoever it damages. Played forward through the store with `SessionConfig.stack`
 * and the engine's own example commands, never a state edit, so it replays like any saved game.
 *
 * The returned function ends the turn, which starts the villain phase; the jump calls it once Board is mounted
 * (the walkthrough collects beats only while Board is up).
 */
import type { SessionConfig } from "../engine/host.js";
import { ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

/** Tiger Shark (01131): "[star] Boost: Give the villain a tough status card." */
export const TIGER_SHARK = "01131";
/** Stampede (01106): "When Revealed (Hero): Rhino attacks you. If a character is damaged by this attack, stun it." */
export const STAMPEDE = "01106";
/** Melter (01132): "[star] Boost: Exhaust each ally you control." Stampede's own attack takes it as its boost. */
export const MELTER = "01132";

export const CARD_ATTACK_DEV_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  modularSetIds: ["masters_of_evil"],
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 17,
  // Round one's villain phase: Tiger Shark is Rhino's boost card, Stampede the encounter card, Melter its attack's boost.
  stack: { encounter: ids(TIGER_SHARK, STAMPEDE, MELTER) },
};

/** Shocker (01103) and Sandman (01102): two boost icons each, no Boost ability. */
export const SHOCKER = "01103";
export const SANDMAN = "01102";

/**
 * The `?screen=villain-boost-spotlight` jump (#1388): the same game with boost cards that print icons only. In hero
 * form Rhino attacks with Shocker as his boost card, then Stampede's attack takes Sandman. `?form=alter-ego` keeps
 * Peter Parker, so Rhino schemes with Shocker's two icons and Stampede surges.
 */
export const BOOST_SPOTLIGHT_DEV_CONFIG: SessionConfig = {
  ...CARD_ATTACK_DEV_CONFIG,
  stack: { encounter: ids(SHOCKER, STAMPEDE, SANDMAN) },
};

/** Starts the game, keeps the opening hand, changes to Spider-Man; the returned function ends the turn. */
export async function startCardAttackDevGame(
  store: SessionStore,
  config: SessionConfig = CARD_ATTACK_DEV_CONFIG,
  heroForm = true,
): Promise<() => Promise<void>> {
  const endTurn = async (): Promise<void> => {
    const turn = await nextTurn(store);
    const end = turn?.legal.find((entry) => entry.action.kind === "endTurn");
    if (end) await store.dispatch(end.example);
    // The end of the turn's hand-size discard: the fewest cards it takes. Anything in the villain phase is left open.
    for (let step = 0; step < 5; step++) {
      const game = store.state.game;
      const actions = store.state.legal?.actions;
      if (!game || actions?.kind !== "choice" || game.step.phase === "villain") return;
      await store.resolveChoice(actions.choice.options.slice(0, actions.choice.minSelections).map((o) => o.optionId));
    }
  };
  await store.start(config);
  const turn = await nextTurn(store);
  const flip = turn?.legal.find((entry) => entry.action.kind === "changeForm");
  if (heroForm && flip && store.state.game?.players[0]?.identity.form === "alterEgo")
    await store.dispatch(flip.example);
  return endTurn;
}
