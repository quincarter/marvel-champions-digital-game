/**
 * The `?screen=board&fixture=grapnel-red-house` dev jump (`scenes/boot-dev-jump.ts`): Cable (THW 2, ATK 2) against Red
 * Skull, with Grapnel Launcher (61023: "make a basic thwart ... your hero gets +1 THW") just discarded and its "Choose a
 * scheme to thwart" open. The Red House (04139, "they may use their ATK instead of their THW") is on offer twice, once
 * for each stat, beside Cable's own side scheme Technovirus Purge (40006); the main scheme has no threat yet. `dev-grapnel-red-house-game.test.ts` proves it.
 *
 * Played forward through the store with `SessionConfig.stack` and the engine's own example commands, never a state edit.
 */
import { CORE_STARTER_DECKS, NEXT_EVOL_STARTER_DECKS } from "@mc/content";
import type { SessionConfig } from "../engine/host.js";
import { codeOf, ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

const GRAPNEL_LAUNCHER = "61023";
const GRAPNEL_ACTION = "61023.grapnel-launcher-action";
const cardsOf = (deck: { cards: readonly { cardId: unknown; quantity: number }[] }): string[] =>
  deck.cards.flatMap((entry) => Array<string>(entry.quantity).fill(entry.cardId as string));

export function grapnelRedHouseConfig(): SessionConfig {
  const cable = NEXT_EVOL_STARTER_DECKS.find((deck) => (deck.id as string) === "cable-leadership")!;
  const justice = CORE_STARTER_DECKS.find((deck) => (deck.id as string) === "core-spider-man-justice")!;
  // Cable's own cards (40002 to 40013) with the Justice and basic cards of the Core Set's Justice deck.
  const deck = [
    ...cardsOf(cable).filter((id) => id <= "40013"),
    ...cardsOf(justice).filter((id) => id > "01009"),
    GRAPNEL_LAUNCHER,
  ];
  return {
    scenarioId: "red-skull",
    difficulty: "standard",
    players: [{ identityCardId: cable.identityCardId as string, deck, aspects: ["justice" as const] }],
    seed: 1,
    // Grapnel Launcher (cost 2) with Genius to pay for it.
    stack: { players: { 0: ids(GRAPNEL_LAUNCHER, "01089") } },
  };
}

/** Starts the game and plays it forward to Grapnel Launcher's "Choose a scheme to thwart". */
export async function startGrapnelRedHouseGame(store: SessionStore): Promise<void> {
  await store.start(grapnelRedHouseConfig());
  for (let step = 0; step < 10; step++) {
    const turn = await nextTurn(store);
    const game = store.state.game;
    if (!turn || !game) return;
    const me = game.players[0]!;
    const launcher = turn.legal.find(
      (entry) => entry.action.kind === "useAbility" && String(entry.action.abilityId) === GRAPNEL_ACTION,
    );
    if (launcher) {
      await store.dispatch(launcher.example);
      // "Which character thwarts" has one answer, the hero; the scheme is the question to stop on.
      const choice = store.state.legal?.actions.kind === "choice" ? store.state.legal.actions.choice : null;
      if (choice?.prompt.kind === "chooseBasicPower") await store.resolveChoice([choice.options[0]!.optionId]);
      return;
    }
    const play = turn.legal.find(
      (entry) => entry.action.kind === "playCard" && codeOf(game, entry.action.instanceId) === GRAPNEL_LAUNCHER,
    );
    const genius = me.hand.find((id) => codeOf(game, id) === "01089");
    const flip = turn.legal.find((entry) => entry.action.kind === "changeForm");
    if (play && genius) await store.dispatch({ ...play.example, payment: [{ fromHand: genius }] } as never);
    else if (flip) await store.dispatch(flip.example);
    else return;
    if (store.state.error) return;
  }
}
