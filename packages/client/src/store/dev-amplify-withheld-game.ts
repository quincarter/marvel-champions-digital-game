/**
 * The `?screen=board&fixture=amplify-withheld` dev jump (`scenes/boot-dev-jump.ts`, issue #1538): a solo Elektra
 * (Aggression) game against Rhino in hero form, with Ninja Stars (63002) on top of the encounter deck and an amplify
 * icon in play (Age of Apocalypse's Ruler of Limbo, 45055, re-carded onto a Core side scheme), opened on a
 * `DevStateHost` at the player's turn. Ending the turn makes Ninja Stars Rhino's boost card; its own Boost moves it out
 * before the count, so the amplify icon adds nothing (ruling December 4, 2026 - Ruling 4), and the log and the villain
 * walkthrough say so. State surgery only stages the situation; the turn is played with the engine's own commands.
 * `dev-amplify-withheld-game.test.ts` proves it.
 */
import { activeEncounterDeckId, type GameState, type InstanceId } from "@mc/engine";
import { PLAYABLE_CARDS, cardId } from "@mc/content";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import type { SessionConfig } from "../engine/host.js";
import { appSession, useDevHost } from "../session.js";
import type { SessionStore } from "./session-store.js";

export const NINJA_STARS = "63002";
/** Age of Apocalypse's Ruler of Limbo: a side scheme printing one amplify icon. */
export const RULER_OF_LIMBO = "45055";
/** Core's Breakin' & Takin' (01107), the side scheme re-carded as Ruler of Limbo. */
const SIDE_SCHEME = "01107";
const NINJA = "Ninja";

export const AMPLIFY_WITHHELD_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "elektra-aggression" }],
  seed: 5,
};

/** Setup's choices with their fewest picks, then Elektra into hero form (its own choices the same way). */
export async function playToHeroForm(store: SessionStore): Promise<void> {
  const answerChoices = async () => {
    for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
      const { choice } = store.state.legal.actions;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
    }
  };
  await answerChoices();
  const legal = store.state.legal?.actions;
  const flip = legal?.kind === "turn" ? legal.legal.find((entry) => entry.action.kind === "changeForm") : undefined;
  if (flip && store.state.game?.players[0]!.identity.form === "alterEgo") await store.dispatch(flip.example);
  await answerChoices();
}

/**
 * `game` with Ninja Stars moved from Elektra's Ninja deck to the top of the encounter deck (as her setup shuffles
 * Ninja cards into it) and Ruler of Limbo in the villain area. Null when either card is missing.
 */
export function stageAmplifyWithheld(
  game: GameState,
): { readonly state: GameState; readonly ninja: InstanceId } | null {
  const seat = game.players[0]!;
  const ninjaDeck = seat.separateDecks[NINJA]?.deck ?? [];
  const ninja = ninjaDeck.find((id) => game.instances[id]?.cardId === cardId(NINJA_STARS));
  const deckId = activeEncounterDeckId(game);
  const pile = game.encounterDecks[deckId]!;
  const scheme =
    pile.deck.find((id) => game.instances[id]?.cardId === cardId(SIDE_SCHEME)) ??
    pile.discard.find((id) => game.instances[id]?.cardId === cardId(SIDE_SCHEME));
  const ruler = PLAYABLE_CARDS.find((c) => c.id === cardId(RULER_OF_LIMBO));
  if (!ninja || !scheme || !ruler) return null;
  const deck = [ninja, ...pile.deck.filter((id) => id !== scheme)];
  const state: GameState = {
    ...game,
    cardPool: { ...game.cardPool, [ruler.id]: ruler },
    players: game.players.map((p, index) =>
      index === 0
        ? {
            ...p,
            separateDecks: {
              ...p.separateDecks,
              [NINJA]: { ...p.separateDecks[NINJA]!, deck: ninjaDeck.filter((id) => id !== ninja) },
            },
          }
        : p,
    ),
    encounterDecks: {
      ...game.encounterDecks,
      [deckId]: { deck, discard: pile.discard.filter((id) => id !== scheme) },
    },
    villainArea: [...game.villainArea, scheme],
    instances: {
      ...game.instances,
      [ninja]: {
        ...game.instances[ninja]!,
        ownerId: null,
        controllerId: null,
        faceup: false,
        home: { kind: "encounterDeck", deckId },
      },
      [scheme]: { ...game.instances[scheme]!, cardId: ruler.id, threat: 2, faceup: true },
    },
  };
  return { state, ninja };
}

/** Starts the game in hero form, stages Ninja Stars and the amplify icon, and opens it on a `DevStateHost`. */
export async function startAmplifyWithheldGame(): Promise<void> {
  const store = appSession().store;
  await store.start(AMPLIFY_WITHHELD_CONFIG);
  await playToHeroForm(store);
  const staged = store.state.game ? stageAmplifyWithheld(store.state.game) : null;
  if (!staged) throw new Error("the amplify-withheld fixture could not be staged");
  useDevHost(new DevStateHost(staged.state, POOL_DEPS));
  await appSession().store.start(AMPLIFY_WITHHELD_CONFIG);
}
