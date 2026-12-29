/**
 * The `?screen=board&fixture=forms&hero=<name>[&side=hero]` dev jump (`scenes/boot-dev-jump.ts`): one hero who changes
 * form or brings a second deck, alone against Rhino at the first player turn, in alter-ego unless `side=hero`, who may
 * change form again at once (a state edit). Played forward on the engine's own commands, for looking at those cards and
 * their motion. `&hand=<codes>` starts those cards of the deck in the first hand. `&cards=N` crowds the play area
 * with the first N cards of the very full table (a state edit made once, as `dev-play-area-full-game.ts` does), and
 * `&labors=out` has two of Hercules's Labors out of their deck: one on Rhino, one in the victory display.
 */
import type { GameState } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { appSession, useDevHost } from "../session.js";
import { ids, nextTurn } from "./dev-game-steps.js";
import { putInPlay, TWENTY_FIVE } from "./dev-play-area-full-game.js";
import type { SessionConfig } from "../engine/host.js";
import type { SessionStore } from "./session-store.js";

export const FORM_DECK_HEROES = {
  spectrum: "spectrum-leadership",
  antman: "ant-leadership",
  wasp: "wsp-aggression",
  angel: "angel-protection",
  vision: "vision-protection",
  elektra: "elektra-aggression",
  strange: "drs-protection",
  storm: "storm-leadership",
  hercules: "hercules-leadership",
  daredevil: "fne-daredevil-justice",
} as const;

export type FormDeckHero = keyof typeof FORM_DECK_HEROES;

export const isFormDeckHero = (name: string | null): name is FormDeckHero => !!name && name in FORM_DECK_HEROES;

/** `hand`: cards of the deck that start on top of it, so they are in the first hand. */
const configOf = (hero: FormDeckHero, hand: readonly string[] = []): SessionConfig => ({
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: FORM_DECK_HEROES[hero] }],
  seed: 3,
  ...(hand.length > 0 ? { stack: { players: { 0: ids(...hand) } } } : {}),
});

/** Plays `store` to the hero's first turn on that side, by the engine's own commands. */
export async function playToFormTurn(
  store: SessionStore,
  hero: FormDeckHero,
  side: "hero" | "alter-ego",
  hand: readonly string[] = [],
): Promise<void> {
  await store.start(configOf(hero, hand));
  const turn = await nextTurn(store);
  if (side === "hero" && store.state.game?.players[0]?.identity.form !== "hero") {
    const change = turn?.legal.find((entry) => entry.action.kind === "changeForm");
    if (change) await store.dispatch(change.example);
    await nextTurn(store);
  }
}

export interface FormDeckEdits {
  readonly cards?: number;
  readonly laborsOut?: boolean;
  readonly hand?: readonly string[];
}

/** Plays that game on `store`, or on the app's own table with the state edits the jump asks for. */
export async function startDevFormDeckGame(
  hero: FormDeckHero,
  side: "hero" | "alter-ego",
  store?: SessionStore,
  { cards = 0, laborsOut = false, hand = [] }: FormDeckEdits = {},
): Promise<void> {
  const played = store ?? appSession().store;
  await playToFormTurn(played, hero, side, hand);
  const { game } = played.state;
  if (!game || store || (cards <= 0 && !laborsOut && side !== "hero")) return;
  const changeable: GameState = {
    ...game,
    players: game.players.map((player) => ({
      ...player,
      identity: { ...player.identity, changedFormThisRound: false },
    })),
  };
  const crowd = cards > 0 ? putInPlay(changeable, TWENTY_FIVE.slice(0, cards)) : changeable;
  useDevHost(new DevStateHost(laborsOut ? withLaborsOut(crowd) : crowd, POOL_DEPS));
  const crowded = appSession().store;
  await crowded.start(configOf(hero, hand));
  await nextTurn(crowded);
}

/** `game` with the first Labor of Hercules's deck attached to the villain and the second in the victory display. */
function withLaborsOut(game: GameState): GameState {
  const seat = game.players[0]!;
  const labors = seat.separateDecks["Labor"]!;
  const [onVillain, won, ...deck] = labors.deck;
  const villain = game.villains[0]!.instanceId;
  const at = (id: typeof villain) => game.instances[id]!;
  return {
    ...game,
    players: [
      { ...seat, separateDecks: { ...seat.separateDecks, Labor: { ...labors, deck } } },
      ...game.players.slice(1),
    ],
    victoryDisplay: [won!, ...game.victoryDisplay],
    instances: {
      ...game.instances,
      [won!]: { ...at(won!), faceup: true },
      [onVillain!]: { ...at(onVillain!), faceup: true, attachedTo: villain },
      [villain]: { ...at(villain), attachments: [...at(villain).attachments, onVillain!] },
    },
  };
}
