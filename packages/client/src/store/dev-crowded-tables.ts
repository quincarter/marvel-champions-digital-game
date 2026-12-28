/**
 * Two crowded tables from real games (#659), for checking that every zone stays readable and every card can be reached:
 * `?screen=board&fixture=wideawake` is Project Wideawake as its setup leaves it, and `&fixture=zola-late` is round 5 of a
 * two-hero Zola game: his second main scheme, four side schemes, and three minions on the first seat.
 */
import type { AnyCard } from "@mc/content";
import type { GameState, InstanceId } from "@mc/engine";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import type { SessionConfig } from "../engine/host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { appSession, useDevHost } from "../session.js";
import { nextTurn } from "./dev-game-steps.js";
import { SessionStore } from "./session-store.js";

export const WIDEAWAKE_CONFIG: SessionConfig = {
  scenarioId: "project-wideawake",
  difficulty: "standard",
  players: [{ starterDeckId: "core-iron-man-aggression" }],
  seed: 7,
};

export const ZOLA_CONFIG: SessionConfig = {
  scenarioId: "zola",
  difficulty: "standard",
  players: [{ starterDeckId: "core-she-hulk-aggression" }, { starterDeckId: "core-captain-marvel-leadership" }],
  seed: 7,
};

/** Test Subjects twice, Under Attack, Personal Challenge. */
const ZOLA_SCHEMES: readonly (readonly [string, number])[] = [
  ["04123", 4],
  ["04123", 4],
  ["01151", 5],
  ["01161", 5],
];
/** Zola's Mutate, Berserk Mutate, Titania. */
const ZOLA_MINIONS = ["04115", "04116", "01162"];

/** `game` with cards of the encounter deck made into `ZOLA_SCHEMES` and `ZOLA_MINIONS`, and out. */
export function zolaLate(game: GameState): GameState {
  const cards = new Map(POOL_CARDS.map((card) => [card.id as string, card]));
  const [deckId, pile] = Object.entries(game.encounterDecks)[0]!;
  const taken: readonly InstanceId[] = pile.deck.slice(0, ZOLA_SCHEMES.length + ZOLA_MINIONS.length);
  const schemes = taken.slice(0, ZOLA_SCHEMES.length);
  const minions = taken.slice(ZOLA_SCHEMES.length);
  const as = (id: InstanceId, code: string, more: object): [InstanceId, object] => [
    id,
    { ...game.instances[id]!, cardId: code as AnyCard["id"], faceup: true, ...more },
  ];
  const [seat, ...others] = game.players;
  return {
    ...game,
    cardPool: {
      ...game.cardPool,
      ...Object.fromEntries([...ZOLA_SCHEMES.map(([code]) => code), ...ZOLA_MINIONS].map((c) => [c, cards.get(c)!])),
    },
    encounterDecks: { ...game.encounterDecks, [deckId]: { ...pile, deck: pile.deck.slice(taken.length) } },
    villainArea: [...game.villainArea, ...schemes],
    players: [{ ...seat!, playArea: [...seat!.playArea, ...minions] }, ...others],
    instances: {
      ...game.instances,
      ...Object.fromEntries([
        ...schemes.map((id, index) => as(id, ZOLA_SCHEMES[index]![0], { threat: ZOLA_SCHEMES[index]![1] })),
        ...minions.map((id, index) => as(id, ZOLA_MINIONS[index]!, {})),
      ]),
    },
  } as GameState;
}

export async function startWideawakeGame(): Promise<void> {
  const store = appSession().store;
  await store.start(WIDEAWAKE_CONFIG);
  await nextTurn(store);
}

export async function startZolaLateGame(): Promise<void> {
  const probe = new SessionStore(new LocalEngineHost());
  await probe.start(ZOLA_CONFIG);
  useDevHost(new DevStateHost(zolaLate(probe.state.game!), POOL_DEPS));
  const store = appSession().store;
  await store.start(ZOLA_CONFIG);
  await nextTurn(store);
}
