/**
 * Two crowded tables from real games (#659), for checking that every zone stays readable and every card can be reached:
 * `?screen=board&fixture=wideawake` is Project Wideawake as its setup leaves it, and `&fixture=zola-late` is round 5 of a
 * two-hero Zola game: his second main scheme, four side schemes, and three minions on the first seat.
 * `&fixture=villain-stack` is a Rhino game with three cards attached to him, a closed stack on a phone
 * (`&beside=1` adds two environments and three minions).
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

/**
 * `zolaLate` with more beside the minions (`&extras=1`): a card attached to the last side scheme, one on Zola, and three
 * Criminal Enterprises with their infamy.
 */
export function zolaExtras(game: GameState): GameState {
  const late = zolaLate(game);
  const cards = new Map(POOL_CARDS.map((card) => [card.id as string, card]));
  const [deckId, pile] = Object.entries(late.encounterDecks)[0]!;
  const taken = pile.deck.slice(0, 5);
  const [onScheme, onVillain, ...environments] = taken as [InstanceId, InstanceId, ...InstanceId[]];
  const scheme = late.villainArea.at(-1)!;
  const villain = late.villains[0]!.instanceId;
  const as = (id: InstanceId, code: string, more: object): [InstanceId, object] => [
    id,
    { ...late.instances[id]!, cardId: code as AnyCard["id"], faceup: true, ...more },
  ];
  const holding = (id: InstanceId, card: InstanceId): [InstanceId, object] => [
    id,
    { ...late.instances[id]!, attachments: [...late.instances[id]!.attachments, card] },
  ];
  return {
    ...late,
    cardPool: {
      ...late.cardPool,
      ...Object.fromEntries(["01098", "01099", "02006a"].map((code) => [code, cards.get(code)!])),
    },
    encounterDecks: { ...late.encounterDecks, [deckId]: { ...pile, deck: pile.deck.slice(taken.length) } },
    villainArea: [...late.villainArea, ...environments],
    instances: {
      ...late.instances,
      ...Object.fromEntries([
        as(onScheme, "01099", { attachedTo: scheme }),
        holding(scheme, onScheme),
        as(onVillain, "01098", { attachedTo: villain }),
        holding(villain, onVillain),
        ...environments.map((id) => as(id, "02006a", { counters: { infamy: 3 } })),
      ]),
    },
  } as GameState;
}

export const VILLAIN_STACK_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 7,
};

/** Armored Rhino Suit and both Charges. */
const RHINO_ATTACHED = ["01098", "01099", "01099"];

/** `game` (Rhino) with `RHINO_ATTACHED` out of the encounter deck and on the villain. */
export function villainStack(game: GameState): GameState {
  const [deckId, pile] = Object.entries(game.encounterDecks)[0]!;
  const taken: InstanceId[] = [];
  for (const code of RHINO_ATTACHED)
    taken.push(pile.deck.find((id) => !taken.includes(id) && game.instances[id]!.cardId === code)!);
  const villain = game.villains[0]!.instanceId;
  const host = game.instances[villain]!;
  return {
    ...game,
    encounterDecks: {
      ...game.encounterDecks,
      [deckId]: { ...pile, deck: pile.deck.filter((id) => !taken.includes(id)) },
    },
    instances: {
      ...game.instances,
      ...Object.fromEntries(taken.map((id) => [id, { ...game.instances[id]!, faceup: true, attachedTo: villain }])),
      [villain]: { ...host, attachments: [...host.attachments, ...taken] },
    },
  } as GameState;
}

/**
 * `villainStack` with two environments and three minions beside it (`&beside=1`): two of the villain's groups at once.
 * The environments are Infinity Stones, neither a place nor a goal, so the schemes leave them in his row.
 */
export function villainStackBeside(game: GameState): GameState {
  const stacked = villainStack(game);
  const cards = new Map(POOL_CARDS.map((card) => [card.id as string, card]));
  const [deckId, pile] = Object.entries(stacked.encounterDecks)[0]!;
  const codes = ["21130", "21135", "01110", "01110", "01101"];
  const taken = pile.deck.slice(0, codes.length);
  const [seat, ...others] = stacked.players;
  return {
    ...stacked,
    cardPool: { ...stacked.cardPool, ...Object.fromEntries(codes.map((code) => [code, cards.get(code)!])) },
    encounterDecks: { ...stacked.encounterDecks, [deckId]: { ...pile, deck: pile.deck.slice(taken.length) } },
    villainArea: [...stacked.villainArea, ...taken.slice(0, 2)],
    players: [{ ...seat!, playArea: [...seat!.playArea, ...taken.slice(2)] }, ...others],
    instances: {
      ...stacked.instances,
      ...Object.fromEntries(
        taken.map((id, index) => [
          id,
          {
            ...stacked.instances[id]!,
            cardId: codes[index] as AnyCard["id"],
            faceup: true,
            ...(index < 2 ? {} : { engagedWith: seat!.playerId }),
          },
        ]),
      ),
    },
  } as GameState;
}

/** The first turn of a game built from a real one by `edit`. */
export async function startEdited(config: SessionConfig, edit: (game: GameState) => GameState): Promise<void> {
  const probe = new SessionStore(new LocalEngineHost());
  await probe.start(config);
  useDevHost(new DevStateHost(edit(probe.state.game!), POOL_DEPS));
  const store = appSession().store;
  await store.start(config);
  await nextTurn(store);
}

export const startVillainStackGame = (beside = false): Promise<void> =>
  startEdited(VILLAIN_STACK_CONFIG, beside ? villainStackBeside : villainStack);

export async function startWideawakeGame(): Promise<void> {
  const store = appSession().store;
  await store.start(WIDEAWAKE_CONFIG);
  await nextTurn(store);
}

export const startZolaLateGame = (extras = false): Promise<void> =>
  startEdited(ZOLA_CONFIG, extras ? zolaExtras : zolaLate);
