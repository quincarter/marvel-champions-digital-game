/**
 * The `?screen=board&fixture=drang-phase` dev jump (`scenes/boot-dev-jump.ts`): Venom (Justice) in hero form against
 * Drang on round 2, with Spider-Sense in play (an upgrade attached to Venom), Grasping Tendrils in hand, and a Badoon
 * Grunt and a Badoon Sentry engaged. Ending the turn gives a villain phase with an interrupt to choose, an attack to
 * defend and two minions to put in order (#659). Played forward on the engine's own commands (`nextTurn`), never a
 * state edit; `dev-drang-phase-game.test.ts` proves it reaches that table.
 */
import { cardsInPlay } from "@mc/engine";
import type { SessionConfig } from "../engine/host.js";
import { appSession } from "../session.js";
import { codeOf, ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

export const VENOM_SPIDER_SENSE = "20009";
export const GRASPING_TENDRILS = "20003";
export const BADOON_GRUNT = "16118";
export const BADOON_SENTRY = "16120";

export const DRANG_PHASE_DEV_CONFIG: SessionConfig = {
  scenarioId: "brotherhood-of-badoon",
  difficulty: "standard",
  players: [{ starterDeckId: "venom-justice" }],
  seed: 3,
  stack: {
    // The opening six (Savage Attacks pay for Spider-Sense), round 1's three, and what round 2's end draws: a second
    // Grasping Tendrils between cards that cannot be played then.
    players: {
      0: ids(
        ...[VENOM_SPIDER_SENSE, GRASPING_TENDRILS, "20006", "20006", "20020", "20020"],
        ...["20015", "20015", "20021"],
        ...["20021", GRASPING_TENDRILS, "20021", "20022"],
      ),
    },
    // The boost for round 1's scheme, then the card dealt: the Grunt, whose own response deals the Sentry.
    encounter: ids(BADOON_SENTRY, BADOON_GRUNT, BADOON_SENTRY),
  },
};

export async function startDrangPhaseDevGame(store: SessionStore = appSession().store): Promise<void> {
  await store.start(DRANG_PHASE_DEV_CONFIG);
  for (let step = 0; step < 12; step++) {
    const turn = await nextTurn(store);
    const game = store.state.game;
    if (!turn || !game) return;
    const me = game.players[0]!;
    if (game.round >= 2 && me.identity.form === "hero") return;
    const inPlay = cardsInPlay(game).some((id) => codeOf(game, id) === VENOM_SPIDER_SENSE);
    const play = inPlay
      ? undefined
      : turn.legal.find(
          (e) => e.action.kind === "playCard" && codeOf(game, e.action.instanceId) === VENOM_SPIDER_SENSE,
        );
    if (play?.example.type === "playCard") {
      const filler = me.hand.filter((id) => ![VENOM_SPIDER_SENSE, GRASPING_TENDRILS].includes(codeOf(game, id)));
      await store.dispatch({ ...play.example, payment: filler.slice(0, 2).map((fromHand) => ({ fromHand })) });
      continue;
    }
    const flip = game.round >= 2 ? turn.legal.find((e) => e.action.kind === "changeForm") : undefined;
    const next = flip ?? turn.legal.find((e) => e.action.kind === "endTurn");
    if (!next) return;
    await store.dispatch(next.example);
  }
}
