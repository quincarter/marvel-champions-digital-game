/**
 * Real one-seat games stopped on a question about the hand alone, one of each kind a hand held large asks besides the
 * end-of-turn discard (`view/held-pick.ts`). Each is played forward through the store on the engine's own example
 * commands. Kept out of `boot.ts`; `dev-hand-pick-game.test.ts` proves each reaches the state it claims.
 *
 * - `"cards"`: Ghost-Spider uses George Stacy (27007), who takes one of the events in her hand: only those are offered.
 *   No state edit (`SessionConfig.stack` sets the opening hand).
 * - `"cost"`: an ally wearing Advanced Suit (45014) defeats a minion, and the Response is paid with one card discarded
 *   from hand. The ally, the suit and the minion are put in play by one state edit before the game starts
 *   (`DevStateHost`), as `dev-play-area-full-game.ts` does.
 * - `"cost-two"`: the same table as `"cost"`, run by a host whose Advanced Suit costs **two** cards. No card in the
 *   pool prints a Response or Interrupt that discards two, so the cost is changed for this game alone, to stage the
 *   engine's own question for one.
 * - `"research"`: Bruce Banner uses Experimental Research (10001b): draw a card, then choose one to discard.
 * - `"meditate"`: Scarlet Witch plays Spiritual Meditation (15019): draw 2, then discard 1.
 * - `"meditate-twice"`: the same card doing it twice, in this game alone: the second discard is asked with the first
 *   card still in the air.
 * - `"bunker"`: Nova uses Champions Mobile Bunker (28020): draw 2, then discard 2.
 */
import type { EngineDeps, GameState, InstanceId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import type { SessionConfig } from "../engine/host.js";
import { appSession, useDevHost } from "../session.js";
import { codeOf, ids, nextTurn, type Turn } from "./dev-game-steps.js";
import { PLAY_AREA_FULL_CONFIG, playAreaFullState, withEnemies } from "./dev-play-area-full-game.js";
import { SessionStore } from "./session-store.js";

export const HAND_PICKS = ["cards", "cost", "cost-two", "research", "meditate", "meditate-twice", "bunker"] as const;
export type HandPick = (typeof HAND_PICKS)[number];

export const GEORGE_STACY = "27007";
export const ADVANCED_SUIT = "45014";
/** Cable (X-FORCE), the ally that wears the suit: its host must be X-FORCE or X-MEN. */
export const SUIT_WEARER = "45011";
export const SPIRITUAL_MEDITATION = "15019";
export const MOBILE_BUNKER = "28020";

export const GEORGE_STACY_DEV_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "ghost-spider" }],
  seed: 3,
  stack: { players: { 0: ids(GEORGE_STACY, "27002", "27004", "27005") } },
};

/** A step this staging counts on was not there: named, so a card or rules change says where it broke. */
const missing = (step: string): never => {
  throw new Error(`hand pick dev game: ${step}`);
};

/** Plays `code` from the hand, paid with the other cards of the hand that are not in `keep`, fewest first. */
export async function play(store: SessionStore, turn: Turn, code: string, keep: readonly string[]): Promise<void> {
  const game = store.state.game!;
  const entry = turn.legal.find(
    (each) => each.action.kind === "playCard" && codeOf(game, each.action.instanceId) === code,
  );
  if (entry?.example.type !== "playCard") return missing(`${code} cannot be played from the hand`);
  const played = entry.example.cardInstanceId;
  const filler = game.players[0]!.hand.filter((id) => id !== played && !keep.includes(codeOf(game, id)));
  for (let paid = 0; paid <= filler.length; paid++) {
    await store.dispatch({ ...entry.example, payment: filler.slice(0, paid).map((fromHand) => ({ fromHand })) });
    if (!store.state.error) return;
  }
  missing(`no payment for ${code} is accepted`);
}

/** Ghost-Spider's game, stopped on George Stacy's pick of an event in hand. */
export async function startGeorgeStacyPick(store: SessionStore): Promise<void> {
  await store.start(GEORGE_STACY_DEV_CONFIG);
  const first = (await nextTurn(store)) ?? missing("no first turn");
  await play(store, first, GEORGE_STACY, ["27002", "27004", "27005"]);
  const turn = (await nextTurn(store)) ?? missing("no turn after George Stacy is played");
  const game = store.state.game!;
  const use =
    turn.legal.find(({ action }) => action.kind === "useAbility" && codeOf(game, action.instanceId) === GEORGE_STACY) ??
    missing("George Stacy's action is not legal");
  await store.dispatch(use.example);
  if (store.state.game?.pendingChoice?.prompt.kind !== "chooseCards") missing("George Stacy asked for no card");
}

export const BRUCE_BANNER_DEV_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "hlk-aggression" }],
  seed: 3,
};

export const MEDITATION_DEV_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "scw-justice" }],
  seed: 3,
  stack: { players: { 0: ids(SPIRITUAL_MEDITATION) } },
};

export const BUNKER_DEV_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "nova-aggression" }],
  seed: 3,
  stack: { players: { 0: ids(MOBILE_BUNKER) } },
};

/** The legal use of `code`'s ability this turn. */
async function use(store: SessionStore, turn: Turn, code: string): Promise<void> {
  const game = store.state.game!;
  const entry =
    turn.legal.find(({ action }) => action.kind === "useAbility" && codeOf(game, action.instanceId) === code) ??
    missing(`${code}'s action is not legal`);
  await store.dispatch(entry.example);
}

/** Answers what comes before the discard with the first options, and checks the discard is asked. */
async function reachDiscard(store: SessionStore, what: string): Promise<void> {
  for (let step = 0; step < 4; step++) {
    const choice = store.state.game?.pendingChoice;
    if (!choice) break;
    if ((choice.prompt.kind === "chooseTarget" || choice.prompt.kind === "chooseCards") && choice.prompt.purpose)
      return;
    await store.resolveChoice(choice.options.slice(0, Math.max(1, choice.minSelections)).map((o) => o.optionId));
  }
  missing(`${what} asked for no discard`);
}

/** Bruce Banner's game, stopped on Experimental Research's discard. */
export async function startExperimentalResearch(store: SessionStore): Promise<void> {
  await store.start(BRUCE_BANNER_DEV_CONFIG);
  const turn = (await nextTurn(store)) ?? missing("no first turn");
  // The action is the identity's own (its alter-ego side).
  const identity = store.state.game!.players[0]!.identity.instanceId;
  const research =
    turn.legal.find(({ action }) => action.kind === "useAbility" && action.instanceId === identity) ??
    missing("Experimental Research is not legal");
  await store.dispatch(research.example);
  await reachDiscard(store, "Experimental Research");
}

/** Scarlet Witch's game, stopped on Spiritual Meditation's discard. */
export async function startMeditationDiscard(store: SessionStore): Promise<void> {
  await store.start(MEDITATION_DEV_CONFIG);
  const turn = (await nextTurn(store)) ?? missing("no first turn");
  await play(store, turn, SPIRITUAL_MEDITATION, []);
  await reachDiscard(store, "Spiritual Meditation");
}

/** Nova's game, stopped on the Bunker's discard of two. */
export async function startBunkerDiscard(store: SessionStore): Promise<void> {
  await store.start(BUNKER_DEV_CONFIG);
  const first = (await nextTurn(store)) ?? missing("no first turn");
  await play(store, first, MOBILE_BUNKER, []);
  const played = (await nextTurn(store)) ?? missing("no turn after the Bunker is played");
  // Its action is a hero's.
  const flip = played.legal.find(({ action }) => action.kind === "changeForm") ?? missing("no way to hero form");
  await store.dispatch(flip.example);
  const turn = (await nextTurn(store)) ?? missing("no turn in hero form");
  await use(store, turn, MOBILE_BUNKER);
  await reachDiscard(store, "the Bunker");
}

/** The table before its first turn: the suited ally in play and a minion one damage from defeat. */
export async function advancedSuitState(): Promise<GameState> {
  const game = withEnemies(await playAreaFullState([SUIT_WEARER, ADVANCED_SUIT]));
  const mine = game.players[0]!.playArea;
  const find = (code: string): InstanceId => mine.find((id) => codeOf(game, id) === code)!;
  const [ally, suit] = [find(SUIT_WEARER), find(ADVANCED_SUIT)];
  const minion = mine.find((id) => game.cardPool[game.instances[id]!.cardId]?.type === "minion")!;
  const card = game.cardPool[game.instances[minion]!.cardId]!;
  const health = "hp" in card && typeof card.hp === "number" ? card.hp : 1;
  return {
    ...game,
    // An attached card is on its host alone: left in the play area too it is in play twice, and answers twice.
    players: [{ ...game.players[0]!, playArea: mine.filter((id) => id !== suit) }, ...game.players.slice(1)],
    instances: {
      ...game.instances,
      [ally]: { ...game.instances[ally]!, exhausted: false, attachments: [suit] },
      [suit]: { ...game.instances[suit]!, exhausted: false, attachedTo: ally },
      [minion]: { ...game.instances[minion]!, damage: health - 1 },
    },
  };
}

/** The suited ally attacks the hurt minion and takes the Response, which then asks what pays for it. */
export async function payAdvancedSuit(store: SessionStore): Promise<void> {
  await store.start(PLAY_AREA_FULL_CONFIG);
  const turn = (await nextTurn(store)) ?? missing("no first turn");
  const game = store.state.game!;
  const attack = turn.legal.find(
    ({ action }) => action.kind === "basicAttack" && codeOf(game, action.instanceId) === SUIT_WEARER,
  );
  if (attack?.example.type !== "basicAttack") return missing("the suited ally cannot attack");
  const hurt =
    game.players[0]!.playArea.find((id) => game.instances[id]!.damage > 0) ?? missing("no hurt minion is engaged");
  await store.dispatch({ ...attack.example, targetInstanceId: hurt });
  for (let step = 0; step < 4; step++) {
    const choice = store.state.game?.pendingChoice;
    if (!choice || choice.prompt.kind === "chooseCostCards") break;
    await store.resolveChoice(choice.options.slice(0, Math.max(1, choice.minSelections)).map((o) => o.optionId));
  }
  if (store.state.game?.pendingChoice?.prompt.kind !== "chooseCostCards") missing("Advanced Suit asked for no card");
}

const SUIT_RESPONSE = "45014.advanced-suit-response";

/** The pool's deps with Advanced Suit's Response costing two cards of the hand. */
export function twoCardSuitDeps(): EngineDeps {
  const suit = POOL_DEPS.abilities[SUIT_RESPONSE] ?? missing("Advanced Suit has no Response");
  const cost = { ...suit.cost, discardFromHand: { ...suit.cost?.discardFromHand, min: 2, max: 2 } };
  return { ...POOL_DEPS, abilities: { ...POOL_DEPS.abilities, [SUIT_RESPONSE]: { ...suit, cost } } };
}

const MEDITATION = "15019.spiritual-meditation-action";

/** Scarlet Witch's game on a host whose Spiritual Meditation does its effects twice over. */
export async function twiceMeditationHost(): Promise<DevStateHost> {
  const card = POOL_DEPS.abilities[MEDITATION] ?? missing("Spiritual Meditation has no action");
  const effects = [...card.effects, ...card.effects];
  const probe = new SessionStore(new LocalEngineHost());
  await probe.start(MEDITATION_DEV_CONFIG);
  const abilities = { ...POOL_DEPS.abilities, [MEDITATION]: { ...card, effects } };
  return new DevStateHost(probe.state.game!, { ...POOL_DEPS, abilities });
}

export async function startHandPickDevGame(which: HandPick): Promise<void> {
  if (which === "cards") return startGeorgeStacyPick(appSession().store);
  if (which === "research") return startExperimentalResearch(appSession().store);
  if (which === "meditate") return startMeditationDiscard(appSession().store);
  if (which === "meditate-twice") {
    useDevHost(await twiceMeditationHost());
    return startMeditationDiscard(appSession().store);
  }
  if (which === "bunker") return startBunkerDiscard(appSession().store);
  const deps = which === "cost-two" ? twoCardSuitDeps() : POOL_DEPS;
  useDevHost(new DevStateHost(await advancedSuitState(), deps));
  await payAdvancedSuit(appSession().store);
}
