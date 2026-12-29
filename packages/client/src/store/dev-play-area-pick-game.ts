/**
 * The `?screen=board&fixture=play-area-pick` dev jump (`scenes/boot-dev-jump.ts`): the full play area
 * (`dev-play-area-full-game.ts`), stopped on Caught Off Guard's (01188) pick of an upgrade or support to discard, where
 * most of the answers are out of sight on the table (#659).
 *
 * `&from=defend` stops one decision earlier, on the villain's attack: answered on the table, the pick then comes up in
 * the same villain phase, with the Board still held read-only by its walkthrough.
 *
 * The same state edit, with Caught Off Guard also moved to where the first villain phase deals it; from there it is
 * played forward on the engine's own commands.
 */
import type { ChoicePrompt, GameState } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { appSession, useDevHost } from "../session.js";
import { CAUGHT_OFF_GUARD_PROMPT } from "./dev-caught-off-guard-game.js";
import { PLAY_AREA_FULL_CONFIG, playAreaFullState, TWENTY_FIVE } from "./dev-play-area-full-game.js";
import type { SessionStore } from "./session-store.js";

const CAUGHT_OFF_GUARD = "01188";

export async function playAreaPickState(codes?: readonly string[]): Promise<GameState> {
  const game = await playAreaFullState(codes);
  const deckId = game.encounterDeckOrder[0]!;
  const encounter = game.encounterDecks[deckId]!;
  const deck = encounter.deck;
  const card = deck.find((id) => game.instances[id]?.cardId === CAUGHT_OFF_GUARD)!;
  const rest = deck.filter((id) => id !== card);
  // One boost card off the top, then the card dealt to the player.
  const stacked = { ...encounter, deck: [rest[0]!, card, ...rest.slice(1)] };
  return { ...game, encounterDecks: { ...game.encounterDecks, [deckId]: stacked } };
}

/** Plays forward to the pick: ends the turn and takes the least of every choice on the way. */
export function playToCaughtOffGuard(store: SessionStore): Promise<void> {
  return playUntil(store, (prompt) => prompt.kind === "chooseTarget" && prompt.title === CAUGHT_OFF_GUARD_PROMPT);
}

/** Plays forward to the villain's attack on the way there: in hero form, so the villain attacks. */
export function playToDefend(store: SessionStore): Promise<void> {
  return playUntil(store, (prompt) => prompt.kind === "declareDefender", { asHero: true });
}

async function playUntil(
  store: SessionStore,
  stop: (prompt: ChoicePrompt) => boolean,
  options: { readonly asHero?: boolean } = {},
): Promise<void> {
  for (let step = 0; step < 60; step++) {
    const actions = store.state.legal?.actions;
    if (!store.state.game || store.state.game.outcome || !actions) return;
    if (actions.kind === "choice") {
      const { choice } = actions;
      if (stop(choice.prompt)) return;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
      continue;
    }
    if (actions.kind !== "turn") return;
    const flip = options.asHero && store.state.game.players[0]!.identity.form === "alterEgo";
    const end = actions.legal.find((entry) => entry.action.kind === (flip ? "changeForm" : "endTurn"));
    if (!end) return;
    await store.dispatch(end.example);
  }
}

export async function startPlayAreaPickGame(cards?: string | null, from?: string | null): Promise<void> {
  const codes = cards === "25" ? TWENTY_FIVE : undefined;
  useDevHost(new DevStateHost(await playAreaPickState(codes), POOL_DEPS));
  const store = appSession().store;
  await store.start(PLAY_AREA_FULL_CONFIG);
  await (from === "defend" ? playToDefend(store) : playToCaughtOffGuard(store));
}
