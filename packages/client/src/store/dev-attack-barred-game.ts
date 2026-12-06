/**
 * The `?screen=board&fixture=attack-barred` dev jump (`scenes/boot-dev-jump.ts`): Hawkeye against Rhino, stopped on
 * Vibranium Arrow's (04009) "deal 6 damage to an enemy" question after Face the Past (49022) has revealed Crossfire and
 * said "You cannot attack the villain this phase". Crossfire is the only enemy offered, and the sheet says why Rhino
 * is not (issue #1236). `dev-attack-barred-game.test.ts` proves it.
 *
 * Played forward through the store with `SessionConfig.stack` and the engine's own example commands, never a state
 * edit: the setup decisions take their minimum, Hawkeye flips to hero form, plays Hawkeye's Bow, then Face the Past
 * (Crossfire's quickstrike attack is not defended), then Vibranium Arrow.
 */
import type { SessionConfig } from "../engine/host.js";
import { codeOf, ids } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

const HAWKEYES_BOW = "04002";
const FACE_THE_PAST = "49022";
const VIBRANIUM_ARROW = "04009";

/** A legal Protection deck around Hawkeye's kit with Face the Past (a player's own deck from issue #1236). */
const HAWKEYE_DECK = [
  ...["04002", "04003", "04004", "04005", "04005", "04006", "04006", "04007", "04007", "04008", "04008", "04009"],
  ...["04009", "04010", "04010", FACE_THE_PAST, "25035", "25035", "27016", "27016", "27016", "01091", "08023"],
  ...["01081", "56046", "60038", "38014", "38014", "64020", "09020", "09015", "09015", "09015", "01088", "01090"],
  ...["01089", "60053", "60048", "60048", "60048"],
];

export const ATTACK_BARRED_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ identityCardId: "04001a", deck: HAWKEYE_DECK, aspects: ["protection"] }],
  seed: 1,
  // The bow, Face the Past, the arrow and resources to pay for them on top of the deck.
  // A second arrow for the `attack-barred-hand` jump (`startAttackBarredHandGame`).
  stack: {
    players: { 0: ids(HAWKEYES_BOW, FACE_THE_PAST, VIBRANIUM_ARROW, "01088", "01089", "01090", VIBRANIUM_ARROW) },
  },
};

/** Answers every open choice with its minimum (Face the Past's search, an undefended quickstrike attack). */
async function answerMinimum(store: SessionStore): Promise<void> {
  for (let step = 0; step < 24 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions;
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
}

/** Plays the hand card with this code through its example command, when it is legal. */
async function playCode(store: SessionStore, code: string): Promise<void> {
  const turn = store.state.legal?.actions;
  const game = store.state.game;
  if (turn?.kind !== "turn" || !game) return;
  const entry = turn.legal.find(
    (candidate) => candidate.action.kind === "playCard" && codeOf(game, candidate.action.instanceId) === code,
  );
  if (entry) await store.dispatch(entry.example);
}

/**
 * The `?screen=board&fixture=attack-barred-hand` dev jump (issue #1241): the same game with Vibranium Arrow's 6 damage
 * dealt to Crossfire, which defeats it. With Face the Past still barring the villain, nothing is left to attack: the
 * second Vibranium Arrow in hand is refused for want of a target, and its tag names Face the Past.
 */
export async function startAttackBarredHandGame(store: SessionStore): Promise<void> {
  await startAttackBarredGame(store);
  await answerMinimum(store);
}

/** Starts the game and plays it forward to Vibranium Arrow's choose-an-enemy question. */
export async function startAttackBarredGame(store: SessionStore): Promise<void> {
  await store.start(ATTACK_BARRED_CONFIG);
  await answerMinimum(store);
  const first = store.state.legal?.actions;
  const flip = first?.kind === "turn" ? first.legal.find((entry) => entry.action.kind === "changeForm") : undefined;
  if (flip) await store.dispatch(flip.example);
  await playCode(store, HAWKEYES_BOW);
  await answerMinimum(store);
  await playCode(store, FACE_THE_PAST);
  await answerMinimum(store);
  await playCode(store, VIBRANIUM_ARROW);
}
