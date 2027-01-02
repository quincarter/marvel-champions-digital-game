/**
 * Real games stopped on questions a table of loose cards once asked in the decision popup (#1829), which now ask with
 * their cards out over the table. Kept out of `boot.ts`; `dev-flyout-game.test.ts` proves each
 * reaches the state it claims.
 *
 * - `"patrol"`: Hydra Patrol (04154) is defeated and each player searches the encounter deck and discard pile for a
 *   HYDRA minion.
 * - `"target"`: the same thwart, answered with Turn the Tide (15015): 3 damage to an enemy, one of them engaged with
 *   the other player, whose cards the table does not draw.
 * - `"target-many"`: the same with six HYDRA minions on the other player, which a desktop's table still lights where
 *   they lie.
 * - `"target-discard"`: `"target"` with Spiritual Meditation's discard added to the card, in this game alone: the hand
 *   is asked while the damage is still on its way.
 * - `"apartment"`: Jessica Drew's Apartment (04034) searches the top five cards of the deck for one that may be taken,
 *   as the Human Torch community pack's Ignition does.
 * - `"mixed"`: Parental Guidance (27003) offers the events of the hand and of the discard pile together.
 */
import type { AnyCard } from "@mc/content";
import type { EngineDeps, GameState, InstanceId } from "@mc/engine";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import type { EngineHost, SessionConfig } from "../engine/host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { appSession, useDevHost } from "../session.js";
import { codeOf, ids, nextTurn, type Turn } from "./dev-game-steps.js";
import { GEORGE_STACY, GEORGE_STACY_DEV_CONFIG, play } from "./dev-hand-pick-game.js";
import { SessionStore } from "./session-store.js";

export const FLYOUTS = ["patrol", "target", "target-many", "target-discard", "apartment", "mixed"] as const;
export type Flyout = (typeof FLYOUTS)[number];

const TURN_THE_TIDE = "15015";
const TURN_THE_TIDE_RESPONSE = "15015.turn-the-tide-response";
const MEDITATION_ACTION = "15019.spiritual-meditation-action";
const HYDRA_PATROL = "04154";
const APARTMENT = "04034";

const PARENTAL_GUIDANCE = "27003";

const PATROL: SessionConfig = {
  scenarioId: "crossbones",
  difficulty: "standard",
  players: [{ starterDeckId: "scw-justice" }, { starterDeckId: "core-she-hulk-aggression" }],
  seed: 3,
  stack: { players: { 0: ids(TURN_THE_TIDE) } },
};
const SEARCH: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "spider-woman-aggression-justice" }],
  seed: 3,
  stack: { players: { 0: ids(APARTMENT) } },
};

const missing = (step: string): never => {
  throw new Error(`flyout dev game: ${step}`);
};

/**
 * The table before its first turn: Hydra Patrol with 1 threat left, and `count` HYDRA minions engaged with the second
 * player.
 */
async function patrolState(count: number): Promise<GameState> {
  const probe = new SessionStore(new LocalEngineHost());
  await probe.start(PATROL);
  const game = probe.state.game!;
  const [deckId, pile] = Object.entries(game.encounterDecks)[0]!;
  const cards = new Map(POOL_CARDS.map((card) => [card.id as string, card]));
  const hydra = (id: InstanceId): boolean => {
    const card = game.cardPool[game.instances[id]!.cardId];
    return card?.type === "minion" && card.traits.some((trait) => /hydra/i.test(trait));
  };
  const printed = pile.deck.find(hydra) ?? missing("no HYDRA minion in the encounter deck");
  // The set has few of them: the others are copies of the one found, in the place of any other card of the deck.
  const { cardId } = game.instances[printed]!;
  const spare = pile.deck.filter((id) => id !== printed && !hydra(id));
  const scheme = spare[0]!;
  const minions = [printed, ...spare.slice(1, count)];
  const out = new Set([...minions, scheme]);
  const [first, second] = game.players;
  return {
    ...game,
    cardPool: { ...game.cardPool, [HYDRA_PATROL]: cards.get(HYDRA_PATROL)! },
    encounterDecks: { ...game.encounterDecks, [deckId]: { ...pile, deck: pile.deck.filter((id) => !out.has(id)) } },
    villainArea: [...game.villainArea, scheme],
    players: [first!, { ...second!, playArea: [...second!.playArea, ...minions] }],
    instances: {
      ...game.instances,
      ...Object.fromEntries(
        minions.map((id) => [id, { ...game.instances[id]!, cardId, faceup: true, engagedWith: second!.playerId }]),
      ),
      [scheme]: { ...game.instances[scheme]!, cardId: HYDRA_PATROL as AnyCard["id"], faceup: true, threat: 1 },
    },
  };
}

/** Turn the Tide with a discard from the hand after its damage. */
function tideDiscardDeps(): EngineDeps {
  const tide = POOL_DEPS.abilities[TURN_THE_TIDE_RESPONSE] ?? missing("Turn the Tide has no response");
  const discard =
    POOL_DEPS.abilities[MEDITATION_ACTION]?.effects.at(-1) ?? missing("Spiritual Meditation discards none");
  const effects = [...tide.effects, discard];
  return { ...POOL_DEPS, abilities: { ...POOL_DEPS.abilities, [TURN_THE_TIDE_RESPONSE]: { ...tide, effects } } };
}

/** The host `which` is played on: an ordinary one, or one that starts from the staged table. */
export async function flyoutHost(which: Flyout): Promise<EngineHost> {
  if (which === "apartment" || which === "mixed") return new LocalEngineHost();
  const deps = which === "target-discard" ? tideDiscardDeps() : POOL_DEPS;
  return new DevStateHost(await patrolState(which === "target-many" ? 6 : 1), deps);
}

const actionOf = (turn: Turn, kind: string, missed: string, fits: (id: InstanceId) => boolean = () => true) =>
  turn.legal.find(({ action }) => action.kind === kind && (!("instanceId" in action) || fits(action.instanceId))) ??
  missing(missed);

async function startApartment(store: SessionStore): Promise<void> {
  await store.start(SEARCH);
  const first = (await nextTurn(store)) ?? missing("no first turn");
  await play(store, first, APARTMENT, []);
  const turn = (await nextTurn(store)) ?? missing("no turn after the Apartment is played");
  const game = store.state.game!;
  const use = actionOf(
    turn,
    "useAbility",
    "the Apartment's action is not legal",
    (id) => codeOf(game, id) === APARTMENT,
  );
  await store.dispatch(use.example);
}

/** George Stacy is paid for with events, so that some lie in the discard pile beside the two kept in the hand. */
async function startMixed(store: SessionStore): Promise<void> {
  const kept = [PARENTAL_GUIDANCE, "27002", "27004"];
  await store.start({
    ...GEORGE_STACY_DEV_CONFIG,
    stack: { players: { 0: ids(GEORGE_STACY, ...kept, "27005", "27005") } },
  });
  const first = (await nextTurn(store)) ?? missing("no first turn");
  await play(store, first, GEORGE_STACY, kept);
  const turn = (await nextTurn(store)) ?? missing("no turn after George Stacy is played");
  await play(store, turn, PARENTAL_GUIDANCE, kept);
}

/** Scarlet Witch thwarts the last threat off Hydra Patrol; what comes before the question asked for is answered. */
async function startPatrol(store: SessionStore, which: Flyout): Promise<void> {
  await store.start(PATROL);
  const first = (await nextTurn(store)) ?? missing("no first turn");
  const me = store.state.game!.players[0]!.identity.instanceId;
  await store.dispatch(actionOf(first, "changeForm", "no way to hero form").example);
  const turn = (await nextTurn(store)) ?? missing("no turn in hero form");
  const thwart = actionOf(turn, "basicThwart", "Scarlet Witch cannot thwart", (id) => id === me);
  const scheme = store.state.game!.villainArea.find((id) => codeOf(store.state.game!, id) === HYDRA_PATROL)!;
  if (thwart.example.type !== "basicThwart") return missing("no thwart to aim");
  await store.dispatch({ ...thwart.example, schemeInstanceId: scheme });
  for (let step = 0; step < 12; step++) {
    const choice = store.state.game?.pendingChoice;
    if (!choice) break;
    const { kind } = choice.prompt;
    if (kind === (which === "patrol" ? "chooseCards" : "chooseTarget")) return;
    // The other question's cards are taken as they come; a response is used.
    const least = Math.max(1, choice.minSelections);
    await store.resolveChoice(choice.options.slice(0, least).map(({ optionId }) => optionId));
  }
}

export async function startFlyout(store: SessionStore, which: Flyout): Promise<void> {
  if (which === "mixed") await startMixed(store);
  else await (which === "apartment" ? startApartment(store) : startPatrol(store, which));
  const kind = which.startsWith("target") ? "chooseTarget" : "chooseCards";
  if (store.state.game?.pendingChoice?.prompt.kind !== kind) missing(`${which} asked for no card`);
}

export async function startFlyoutDevGame(which: Flyout): Promise<void> {
  if (which !== "apartment" && which !== "mixed") useDevHost(await flyoutHost(which));
  await startFlyout(appSession().store, which);
}
