/**
 * Real games stopped on a question about cards found in a deck (`view/found-cards.ts`), one of each kind. Each is played
 * forward through the store on the engine's own example commands. Kept out of `boot.ts`; `dev-deck-pick-game.test.ts`
 * proves each reaches the state it claims.
 *
 * - `"few"`: Tony Stark's Futurist (01029b): one of the top three cards of the deck goes to hand.
 * - `"covered"`: the same with a second seat at the screen, so the cards are for one player's eyes.
 * - `"covered-many"`: `"many"` with a second seat at the screen.
 * - `"many"`: Shuri (01041) enters play and any upgrade of the deck may be taken.
 * - `"look"`: Falcon (03011) enters play and the top three cards of the encounter deck are looked at, none picked.
 * - `"discard"`: Heimdall (06020) looks at the top three cards of the encounter deck, and one is discarded.
 * - `"order"`: Heimdall (06020) has looked at three, discarded one, and the other two go back in any order.
 */
import type { SessionConfig } from "../engine/host.js";
import { appSession } from "../session.js";
import { ids, nextTurn, type Turn } from "./dev-game-steps.js";
import { play } from "./dev-hand-pick-game.js";
import type { SessionStore } from "./session-store.js";

export const DECK_PICKS = ["few", "covered", "covered-many", "many", "look", "discard", "order"] as const;
export type DeckPick = (typeof DECK_PICKS)[number];

const SHURI = "01041";
const FALCON = "03011";
const HEIMDALL = "06020";

const game = (players: SessionConfig["players"], hand: readonly string[] = []): SessionConfig => ({
  scenarioId: "rhino",
  difficulty: "standard",
  players,
  seed: 3,
  ...(hand.length > 0 ? { stack: { players: { 0: ids(...hand) } } } : {}),
});
const IRON_MAN = { starterDeckId: "core-iron-man-aggression" };
const SPIDER_MAN = { starterDeckId: "core-spider-man-justice" };
const BLACK_PANTHER = { starterDeckId: "core-black-panther-protection" };

const CONFIGS: Record<DeckPick, SessionConfig> = {
  few: game([IRON_MAN]),
  covered: game([IRON_MAN, SPIDER_MAN]),
  "covered-many": game([BLACK_PANTHER, SPIDER_MAN], [SHURI]),
  many: game([BLACK_PANTHER], [SHURI]),
  look: game([{ starterDeckId: "cap-leadership" }], [FALCON]),
  discard: game([{ starterDeckId: "thor-aggression" }], [HEIMDALL]),
  order: game([{ starterDeckId: "thor-aggression" }], [HEIMDALL]),
};
/** The card played from the hand to be asked; the others use the identity's own action. */
const PLAYED: Partial<Record<DeckPick, string>> = {
  "covered-many": SHURI,
  many: SHURI,
  look: FALCON,
  discard: HEIMDALL,
  order: HEIMDALL,
};

const missing = (step: string): never => {
  throw new Error(`deck pick dev game: ${step}`);
};

async function useIdentity(store: SessionStore, turn: Turn): Promise<void> {
  const identity = store.state.game!.players[0]!.identity.instanceId;
  const entry =
    turn.legal.find(({ action }) => action.kind === "useAbility" && action.instanceId === identity) ??
    missing("the identity's action is not legal");
  await store.dispatch(entry.example);
}

export async function startDeckPick(store: SessionStore, which: DeckPick): Promise<void> {
  await store.start(CONFIGS[which]);
  const turn = (await nextTurn(store)) ?? missing("no first turn");
  const card = PLAYED[which];
  await (card ? play(store, turn, card, []) : useIdentity(store, turn));
  const kind = which === "look" ? "lookAt" : which === "order" ? "orderCards" : "chooseCards";
  for (let step = 0; step < 4; step++) {
    const choice = store.state.game?.pendingChoice;
    if (!choice || choice.prompt.kind === kind) break;
    await store.resolveChoice(choice.options.slice(0, 1).map((option) => option.optionId));
  }
  if (store.state.game?.pendingChoice?.prompt.kind !== kind) missing(`${which} asked for no card`);
}

export const startDeckPickDevGame = (which: DeckPick): Promise<void> => startDeckPick(appSession().store, which);
