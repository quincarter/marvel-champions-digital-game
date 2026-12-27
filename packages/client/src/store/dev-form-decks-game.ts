/**
 * The `?screen=board&fixture=forms&hero=<name>[&side=hero]` dev jump (`scenes/boot-dev-jump.ts`): one hero who changes
 * form or brings a second deck, alone against Rhino at the first player turn, in alter-ego unless `side=hero`. Played
 * forward on the engine's own commands, for looking at those cards and their motion. `&cards=N` crowds the play area
 * with the first N cards of the very full table (a state edit made once, as `dev-play-area-full-game.ts` does).
 */
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { appSession, useDevHost } from "../session.js";
import { nextTurn } from "./dev-game-steps.js";
import { putInPlay, TWENTY_FIVE } from "./dev-play-area-full-game.js";
import type { SessionConfig } from "../engine/host.js";
import type { SessionStore } from "./session-store.js";

export const FORM_DECK_HEROES = {
  spectrum: "spectrum-leadership",
  antman: "ant-leadership",
  wasp: "wsp-aggression",
  vision: "vision-protection",
  elektra: "elektra-aggression",
  strange: "drs-protection",
  storm: "storm-leadership",
  hercules: "hercules-leadership",
  daredevil: "fne-daredevil-justice",
} as const;

export type FormDeckHero = keyof typeof FORM_DECK_HEROES;

export const isFormDeckHero = (name: string | null): name is FormDeckHero => !!name && name in FORM_DECK_HEROES;

export async function startDevFormDeckGame(
  hero: FormDeckHero,
  side: "hero" | "alter-ego",
  store: SessionStore = appSession().store,
  cards = 0,
): Promise<void> {
  const config: SessionConfig = {
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: FORM_DECK_HEROES[hero] }],
    seed: 3,
  };
  await store.start(config);
  const turn = await nextTurn(store);
  if (side === "hero" && store.state.game?.players[0]?.identity.form !== "hero") {
    const change = turn?.legal.find((entry) => entry.action.kind === "changeForm");
    if (change) await store.dispatch(change.example);
    await nextTurn(store);
  }
  if (cards <= 0 || !store.state.game) return;
  useDevHost(new DevStateHost(putInPlay(store.state.game, TWENTY_FIVE.slice(0, cards)), POOL_DEPS));
  const crowded = appSession().store;
  await crowded.start(config);
  await nextTurn(crowded);
}
