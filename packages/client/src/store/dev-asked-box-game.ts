/**
 * Real Rhino games stopped on a question a table of loose cards asks beside the asking card (#659, `view/asked-box.ts`).
 * Each is played forward through the store on the engine's own example commands, with the opening hand and the top of
 * the encounter deck set by `SessionConfig.stack`; no state is edited. `view/asked-box.test.ts` proves each reaches
 * the question it claims.
 *
 * - `"effects"`: Spider-Man plays Nick Fury (01084), who asks one of three effects.
 * - `"response"`: Daredevil (01058) has thwarted, and his Response is offered.
 * - `"abilities"`: Black Panther has defended, and two Responses from different cards are offered at once: Indomitable
 *   (01082, in play) and Counter-Punch (01077, in the hand).
 * - `"number"`: Gambit attacks with a card and uses Throw de Card (37001a), whose cost is a number of charge counters.
 * - `"scheme"`: Spider-Man plays For Justice! (01060) with a side scheme beside the main scheme, and picks which.
 */
import type { SessionConfig } from "../engine/host.js";
import { MECHANIC_TRYIT_CONFIGS } from "../guide/mechanic-tryit-config.js";
import { appSession } from "../session.js";
import { codeOf, ids, nextTurn, type Turn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

export const ASKED_BOXES = ["effects", "response", "abilities", "number", "scheme"] as const;
export type AskedBoxPick = (typeof ASKED_BOXES)[number];

export const NICK_FURY = "01084";
export const DAREDEVIL = "01058";
export const FOR_JUSTICE = "01060";
export const BREAKIN_AND_TAKIN = "01107";
export const COUNTER_PUNCH = "01077";
export const INDOMITABLE = "01082";

const configOf = (hand: readonly string[], seats: number, encounter: readonly string[] = []): SessionConfig => ({
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-captain-marvel-leadership" }].slice(
    0,
    seats,
  ),
  seed: 7,
  stack: { players: { 0: ids(...hand) }, ...(encounter.length ? { encounter: ids(...encounter) } : {}) },
});

const missing = (step: string): never => {
  throw new Error(`asked box dev game: ${step}`);
};

/** Plays `code` from the hand, paid with as few of the other cards as the engine takes. */
async function play(store: SessionStore, turn: Turn, code: string): Promise<void> {
  const game = store.state.game!;
  const entry = turn.legal.find(({ action }) => action.kind === "playCard" && codeOf(game, action.instanceId) === code);
  if (entry?.example.type !== "playCard") return missing(`${code} cannot be played from the hand`);
  const played = entry.example.cardInstanceId;
  const filler = game.players[0]!.hand.filter((id) => id !== played);
  for (let paid = 0; paid <= filler.length; paid++) {
    await store.dispatch({ ...entry.example, payment: filler.slice(0, paid).map((fromHand) => ({ fromHand })) });
    if (!store.state.error) return;
  }
  missing(`no payment for ${code} is accepted`);
}

/** The first player's next turn that offers `kind`: the other seats' turns are ended on the way. */
async function turnWith(store: SessionStore, kind: string): Promise<Turn> {
  for (let guard = 0; guard < 8; guard++) {
    const turn = (await nextTurn(store)) ?? missing("no turn");
    const game = store.state.game!;
    const mine =
      game.step.phase === "player" && "activePlayerId" in game.step
        ? game.step.activePlayerId === game.players[0]!.playerId
        : false;
    if (mine) {
      if (!turn.legal.some(({ action }) => action.kind === kind)) return missing(`no ${kind} this turn`);
      return turn;
    }
    await endTurn(store, turn);
  }
  return missing("the first player's turn never came");
}

async function endTurn(store: SessionStore, turn: Turn): Promise<void> {
  await store.dispatch(turn.legal.find(({ action }) => action.kind === "endTurn")!.example);
}

/** Ends turns until the villain phase has been played and the next round is under way. */
async function nextRound(store: SessionStore): Promise<void> {
  const round = store.state.game!.round;
  for (let guard = 0; guard < 8 && store.state.game!.round === round; guard++) {
    await endTurn(store, (await nextTurn(store)) ?? missing("no turn"));
    await nextTurn(store);
  }
}

export async function startOneOfEffects(store: SessionStore, seats = 1): Promise<void> {
  await store.start(configOf([NICK_FURY], seats));
  await play(store, await turnWith(store, "playCard"), NICK_FURY);
  if (store.state.game?.pendingChoice?.prompt.kind !== "chooseOption") missing("Nick Fury asked for no effect");
}

export async function startResponse(store: SessionStore, seats = 1): Promise<void> {
  await store.start(configOf([DAREDEVIL], seats));
  // A villain phase first puts threat on the main scheme, so there is something to thwart.
  await nextRound(store);
  await play(store, await turnWith(store, "playCard"), DAREDEVIL);
  const turn = await turnWith(store, "basicThwart");
  const game = store.state.game!;
  const thwart =
    turn.legal.find(({ action }) => action.kind === "basicThwart" && codeOf(game, action.instanceId) === DAREDEVIL) ??
    missing("Daredevil cannot thwart");
  await store.dispatch(thwart.example);
  if (store.state.game?.pendingChoice?.prompt.kind !== "chooseTriggers") missing("Daredevil offered no Response");
}

export async function startSchemePick(store: SessionStore, seats = 1): Promise<void> {
  // The side scheme is revealed in the first villain phase, after the villain's boost card.
  await store.start(
    configOf([FOR_JUSTICE], seats, ["01108", ...Array<string>(seats - 1).fill("01109"), BREAKIN_AND_TAKIN]),
  );
  await nextRound(store);
  const second = await turnWith(store, "changeForm");
  await store.dispatch(second.legal.find(({ action }) => action.kind === "changeForm")!.example);
  await play(store, await turnWith(store, "playCard"), FOR_JUSTICE);
  if (store.state.game?.pendingChoice?.prompt.kind !== "chooseTarget") missing("For Justice! asked for no scheme");
}

export async function startTwoResponses(store: SessionStore): Promise<void> {
  await store.start({
    ...configOf([], 1),
    players: [{ starterDeckId: "core-black-panther-protection" }],
    // The second card pays for the upgrade, so Counter-Punch stays in the hand.
    stack: { players: { 0: ids(INDOMITABLE, "01080", COUNTER_PUNCH) } },
  });
  await play(store, await turnWith(store, "playCard"), INDOMITABLE);
  const first = await turnWith(store, "changeForm");
  await store.dispatch(first.legal.find(({ action }) => action.kind === "changeForm")!.example);
  await endTurn(store, await turnWith(store, "endTurn"));
  for (let guard = 0; guard < 40; guard++) {
    const choice = store.state.game?.pendingChoice;
    if (!choice) return missing("the villain never attacked");
    if (choice.prompt.kind === "chooseTriggers" && choice.options.length > 1) return;
    // The hero defends; everything else on the way is answered with as little as it takes.
    const hero = store.state.game!.players[0]!.identity.instanceId;
    const picks =
      choice.prompt.kind === "declareDefender"
        ? choice.options.filter((option) => option.ref.kind === "card" && option.ref.instanceId === hero).slice(0, 1)
        : choice.options.slice(0, choice.minSelections);
    await store.resolveChoice(picks.map((option) => option.optionId));
  }
  return missing("two Responses were never offered at once");
}

const CHARGED_CARD = "37006";

export async function startNumber(store: SessionStore): Promise<void> {
  await store.start(MECHANIC_TRYIT_CONFIGS.gambit.config);
  const first = await turnWith(store, "changeForm");
  await store.dispatch(first.legal.find(({ action }) => action.kind === "changeForm")!.example);
  // Charge de Card and the card that pays each put a counter on him.
  const charge = (await turnWith(store, "useAbility")).legal.find(({ action }) => action.kind === "useAbility");
  await store.dispatch((charge ?? missing("Gambit cannot charge a card")).example);
  await play(store, await turnWith(store, "playCard"), CHARGED_CARD);
  for (let guard = 0; guard < 8; guard++) {
    const choice = store.state.game?.pendingChoice ?? missing("Throw de Card asked for no number");
    if (choice.prompt.kind === "chooseCostCounters") return;
    const picks = choice.prompt.kind === "chooseTriggers" ? choice.options : choice.options.slice(0, 1);
    await store.resolveChoice(picks.map((option) => option.optionId));
  }
  missing("Throw de Card asked for no number");
}

export async function startAskedBoxDevGame(which: AskedBoxPick, seats = 1): Promise<void> {
  const { store } = appSession();
  if (which === "effects") return startOneOfEffects(store, seats);
  if (which === "response") return startResponse(store, seats);
  if (which === "abilities") return startTwoResponses(store);
  if (which === "number") return startNumber(store);
  return startSchemePick(store, seats);
}
