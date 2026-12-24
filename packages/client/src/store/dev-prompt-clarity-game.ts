/**
 * The `?screen=board&fixture=prompt-*` dev jumps (`scenes/boot-dev-jump.ts`, issue #1655): real Rhino games stopped
 * where a prompt's wording shows, played forward through the store on the engine's own example commands, never a state
 * edit.
 *
 * - `prompt-cost-damage`: She-Hulk pays Focused Rage's 1 damage with an Energy Barrier in play, whose interrupt would
 *   leave the cost unpaid.
 * - `prompt-cost-villain`: the same warning in the villain phase: X-23 takes Grim Resolve's 1 damage to pay for
 *   Get Behind Me!, with an Energy Barrier in play.
 * - `prompt-harms-way`: Echo's In Harm's Way, asking which enemy takes its X damage.
 * - `prompt-mitigated`: She-Hulk's turn with Mitigated Threat in hand and Breakin' & Takin' (a hazard icon) in play.
 * - `prompt-additional`: Luke Cage's turn with Cruisin' for a Bruisin' (his attacks deal 2 more) on Shocker
 *   and not on Rhino.
 */
import type { SessionConfig } from "../engine/host.js";
import { codeOf, copies, ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

export const FOCUSED_RAGE = "01027";
export const ENERGY_BARRIER = "05017";
export const MITIGATED_THREAT = "61040";
export const IN_HARMS_WAY = "60050";
export const CRUISIN = "62009";
export const GRIM_RESOLVE = "43010";
const GET_BEHIND_ME = "01078";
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

/** X-23's own cards with the Protection cards the villain phase prompt needs. */
const X_23_DECK = [
  ...["43002", "43003", ...copies("43004", 2), ...copies("43005", 3), ...copies("43006", 2), "43007", "43008", "43009"],
  ...[GRIM_RESOLVE, "43011", ...copies("43012", 2)],
  ...copies(ENERGY_BARRIER, 3),
  ...[
    "01075",
    "01076",
    ...copies("01077", 2),
    ...copies(GET_BEHIND_ME, 3),
    ...copies("01079", 2),
    ...copies("01080", 3),
  ],
  ...["01083", "01084", "01085", "01086", "01087", ...RESOURCES, "01091", "01092"],
];

export const PROMPT_CLARITY_CONFIGS: Readonly<Record<string, SessionConfig>> = {
  "prompt-cost-damage": sheHulk({ players: { 0: ids(FOCUSED_RAGE, ENERGY_BARRIER, ...RESOURCES, "01026") } }),
  "prompt-cost-villain": {
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ identityCardId: "43001a", deck: X_23_DECK, aspects: ["protection"] }],
    seed: 1,
    stack: {
      players: { 0: ids(GRIM_RESOLVE, ENERGY_BARRIER, GET_BEHIND_ME, ...RESOURCES) },
      encounter: ids("01104", "01105"),
    },
  },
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

/** From the end of the turn, declines everything but Get Behind Me!, up to the damage that pays for it. */
async function toVillainCost(store: SessionStore): Promise<void> {
  await take(store, "endTurn");
  for (let guard = 0; guard < 60; guard++) {
    const game = store.state.game;
    const actions = store.state.legal?.actions;
    if (!game || actions?.kind !== "choice") return;
    const { choice } = actions;
    if (choice.prompt.kind === "chooseTriggers" && choice.prompt.event.kind === "dealDamage") {
      if (choice.prompt.event.fromAttack !== true) return;
    }
    // Get Behind Me!, then Grim Resolve to pay for it.
    const wanted = choice.options.find(
      ({ ref }) =>
        (ref.kind === "ability" || ref.kind === "card") &&
        [GET_BEHIND_ME, GRIM_RESOLVE].includes(codeOf(game, ref.instanceId)) &&
        choice.prompt.kind !== "discardDownToHandSize",
    );
    const picks = wanted ? [wanted] : choice.options.slice(0, choice.minSelections);
    await store.resolveChoice(picks.map((option) => option.optionId));
  }
}

/**
 * Starts the fixture. The returned function plays what must wait for the board, which collects the villain phase's
 * beats.
 */
export async function startPromptClarityGame(store: SessionStore, fixture: string): Promise<() => Promise<void>> {
  if (fixture !== "prompt-cost-villain") {
    await toPrompt(store, fixture);
    return async () => {};
  }
  await store.start(PROMPT_CLARITY_CONFIGS[fixture]!);
  await playCode(store, GRIM_RESOLVE);
  await playCode(store, ENERGY_BARRIER);
  await take(store, "changeForm");
  return () => toVillainCost(store);
}

async function toPrompt(store: SessionStore, fixture: string): Promise<void> {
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
