/**
 * The `?screen=board&fixture=prompt-*` dev jumps (`scenes/boot-dev-jump.ts`, issue #1655): real Rhino games stopped where
 * a prompt's wording shows, played forward through the store on the engine's own example commands, never a state edit.
 *
 * - `prompt-cost-damage`: She-Hulk pays Focused Rage's 1 damage with an Energy Barrier in play, whose interrupt would
 *   leave the cost unpaid.
 * - `prompt-harms-way`: Echo's In Harm's Way, asking which enemy takes its X damage.
 * - `prompt-mitigated`: She-Hulk's turn with Mitigated Threat in hand and Breakin' & Takin' (a hazard icon) in play.
 * - `prompt-additional`: Luke Cage's turn with Cruisin' for a Bruisin' (his attacks deal 2 more) on Shocker and not on Rhino.
 */
import type { SessionConfig } from "../engine/host.js";
import { codeOf, copies, ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

export const FOCUSED_RAGE = "01027";
export const ENERGY_BARRIER = "05017";
export const MITIGATED_THREAT = "61040";
export const IN_HARMS_WAY = "60050";
export const CRUISIN = "62009";
const SHOCKER = "01103";
export const BREAKIN = "01107";
const RESOURCES = ["01088", "01089", "01090"];

/** She-Hulk's own cards (each at its set's quantity) with the Protection cards the prompts need. */
const SHE_HULK_DECK = [
  ...["01020", "01021", ...copies("01022", 2), ...copies("01023", 2), ...copies("01024", 3), "01025", "01026"],
  ...[...copies(FOCUSED_RAGE, 2), ...copies("01028", 2)],
  ...copies(ENERGY_BARRIER, 3),
  ...copies(MITIGATED_THREAT, 3),
  ...["01075", "01076", ...copies("01077", 2), ...copies("01078", 3), ...copies("01079", 2), ...copies("01080", 3)],
  ...["01083", "01084", "01085", "01086", "01087", ...RESOURCES, "01091", "01092"],
];

const sheHulk = (stack: SessionConfig["stack"]): SessionConfig => ({
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ identityCardId: "01019a", deck: SHE_HULK_DECK, aspects: ["protection"] }],
  seed: 1,
  ...(stack ? { stack } : {}),
});

export const PROMPT_CLARITY_CONFIGS: Readonly<Record<string, SessionConfig>> = {
  "prompt-cost-damage": sheHulk({ players: { 0: ids(FOCUSED_RAGE, ENERGY_BARRIER, ...RESOURCES, "01026") } }),
  // Rhino's boost and the round's reveal; the side scheme is what comes off the deck second.
  "prompt-mitigated": sheHulk({
    players: { 0: ids(MITIGATED_THREAT, ...RESOURCES, "01026", "01028") },
    encounter: ids("01104", BREAKIN),
  }),
  "prompt-additional": {
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "luke-cage-leadership" }],
    seed: 1,
    stack: { players: { 0: ids(CRUISIN) }, encounter: ids("01104", SHOCKER) },
  },
  "prompt-harms-way": {
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "fne-echo-protection" }],
    seed: 1,
    stack: { players: { 0: ids(IN_HARMS_WAY, "60057", "60058", "60059") }, encounter: ids("01104", SHOCKER) },
  },
};

/** Plays the hand card with this code by its example command, when it is legal. */
async function playCode(store: SessionStore, code: string): Promise<void> {
  const turn = await nextTurn(store);
  const game = store.state.game;
  const entry = game
    ? turn?.legal.find((e) => e.action.kind === "playCard" && codeOf(game, e.action.instanceId) === code)
    : undefined;
  if (entry) await store.dispatch(entry.example);
}

async function take(store: SessionStore, kind: "changeForm" | "endTurn"): Promise<void> {
  const entry = (await nextTurn(store))?.legal.find((e) => e.action.kind === kind);
  if (entry) await store.dispatch(entry.example);
}

export async function startPromptClarityGame(store: SessionStore, fixture: string): Promise<void> {
  const config = PROMPT_CLARITY_CONFIGS[fixture];
  if (!config) throw new Error(`no prompt fixture "${fixture}"`);
  await store.start(config);
  if (fixture === "prompt-cost-damage") {
    await playCode(store, ENERGY_BARRIER);
    await playCode(store, FOCUSED_RAGE);
    await take(store, "changeForm");
    const turn = await nextTurn(store);
    const game = store.state.game!;
    const use = turn?.legal.find(
      (e) => e.action.kind === "useAbility" && codeOf(game, e.action.instanceId) === FOCUSED_RAGE,
    );
    if (use) await store.dispatch(use.example);
    return;
  }
  if (fixture === "prompt-mitigated") {
    await take(store, "endTurn");
    await nextTurn(store);
    return;
  }
  // Shocker is revealed at the end of the first round, so there are two enemies to choose from.
  await take(store, "endTurn");
  await take(store, "changeForm");
  await playCode(store, fixture === "prompt-additional" ? CRUISIN : IN_HARMS_WAY);
  if (fixture === "prompt-additional") {
    await nextTurn(store);
    return;
  }
  // Echo's own response to the event comes first.
  if (store.state.game?.pendingChoice?.prompt.kind === "chooseTriggers") await store.resolveChoice([]);
}
