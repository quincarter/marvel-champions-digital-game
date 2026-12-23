/**
 * The `?screen=board&fixture=space-pirates[&card=commander]` dev jump (`scenes/boot-dev-jump.ts`, issue #1655): a real
 * Nebula game with the Space Pirates set, stopped at the hero's turn with a Pirate Lackey (or Pirate Commander) the next
 * encounter card. Ending the turn reveals it, its Quickstrike attack lands and its Forced Response removes a card of the
 * player's deck (Commander: of their hand) from the game, which the table shows. Nothing here edits a state, so it
 * replays byte for byte from its seed and commands.
 */
import { cardId } from "@mc/content";
import type { SessionConfig } from "../engine/host.js";
import { appSession } from "../session.js";
import { nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

export const PIRATE_COMMANDER = "16138";
export const PIRATE_LACKEY = "16139";
/** Nebula's setup discards until a Technique: one on top, so nothing under it is thrown away. */
const SETUP_TECHNIQUE = "16097";
/** Discarded by setup before the villain phase. */
const SETUP_DISCARD = "16102";
/** The villain's boost card: one with no boost ability of its own to get in the way. */
const BOOST_FILLER = "16100";

export function spacePiratesConfig(pirate: string, deck = "core-spider-man-justice"): SessionConfig {
  return {
    scenarioId: "nebula",
    difficulty: "standard",
    modularSetIds: ["space_pirates"],
    players: [{ starterDeckId: deck }],
    seed: 5,
    stack: { encounter: [cardId(SETUP_TECHNIQUE), cardId(SETUP_DISCARD), cardId(BOOST_FILLER), cardId(pirate)] },
  };
}

/** Starts the game and flips to hero form, so the pirate's Quickstrike has someone to attack. */
export async function playToSpacePirates(
  store: SessionStore,
  pirate: string = PIRATE_LACKEY,
  deck?: string,
): Promise<boolean> {
  await store.start(spacePiratesConfig(pirate, deck));
  const turn = await nextTurn(store);
  const flip = turn?.legal.find((entry) => entry.action.kind === "changeForm");
  if (!flip) return false;
  await store.dispatch(flip.example);
  return (await nextTurn(store)) !== null;
}

export async function startDevSpacePiratesGame(card: string | null): Promise<boolean> {
  return playToSpacePirates(appSession().store, card === "commander" ? PIRATE_COMMANDER : PIRATE_LACKEY);
}
