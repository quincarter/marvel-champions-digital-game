/**
 * The `?screen=board&fixture=crowded-hero` dev jump (`scenes/boot-dev-jump.ts`): a solo Drax game against Rhino stopped
 * on Drax's second turn with his identity panel as full as play makes it, for checking that the stat badges and the HP
 * plate keep their room (a Discord report from the macOS preview: with a stun, Retaliate, the hand size note, the
 * exhausted badge, vengeance counters and four upgrades, the THW/ATK/DEF badges shrank and the HP plate ran out of the
 * panel). `dev-crowded-hero-game.test.ts` proves it reaches the state.
 *
 * Played forward through the store with `SessionConfig.stack` and the engine's own example commands, never a state
 * edit. Round 1 Drax flips to hero form and plays his Knife, his Other Knife (Retaliate 1 in hero form) and DWI Theet
 * Mastery. In the villain phase he defends Rhino's attack (and stays exhausted), then Stampede's attack damages him and
 * stuns him; each attack gives him a vengeance counter. Round 2 he plays Indomitable, his fourth upgrade.
 */
import type { GameState } from "@mc/engine";
import type { SessionConfig } from "../engine/host.js";
import { codeOf, ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

const DRAX_KNIFE = "19008";
const OTHER_KNIFE = "19009";
const DWI_THEET = "19010";
const INDOMITABLE = "19019";
const UPGRADES = [DRAX_KNIFE, OTHER_KNIFE, DWI_THEET, INDOMITABLE];
const HARD_TO_KEEP_DOWN = "01104";
const STAMPEDE = "01106";

export const CROWDED_HERO_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "drax-protection" }],
  seed: 1,
  stack: {
    // The opening six: three upgrades and three resources to pay for them; the round 1 draw brings Indomitable.
    players: { 0: ids(DRAX_KNIFE, OTHER_KNIFE, DWI_THEET, "19022", "19023", "19024", INDOMITABLE, "19017") },
    // Rhino's boost (no icons), the encounter card dealt to Drax (Stampede), then Stampede's own boost.
    encounter: ids(HARD_TO_KEEP_DOWN, STAMPEDE, HARD_TO_KEEP_DOWN),
  },
};

const UPGRADE_SET = new Set(UPGRADES);

/** Drax's upgrades attached to him. */
export const draxUpgrades = (game: GameState): number =>
  (game.instances[game.players[0]!.identity.instanceId]?.attachments ?? []).filter((id) =>
    UPGRADE_SET.has(codeOf(game, id)),
  ).length;

/** True once the panel carries everything the report showed: four upgrades, stunned, exhausted, counters. */
export function crowdedHeroReached(game: GameState): boolean {
  const drax = game.instances[game.players[0]!.identity.instanceId];
  return (
    draxUpgrades(game) === 4 &&
    drax?.exhausted === true &&
    (drax.statuses?.stunned ?? 0) > 0 &&
    Object.values(drax.counters ?? {}).some((count) => (count ?? 0) > 0)
  );
}

/** Plays `code` from the active seat's hand, paying with the fewest non-upgrade hand cards that work. */
async function play(store: SessionStore, code: string): Promise<boolean> {
  const turn = store.state.legal?.actions;
  const game = store.state.game;
  if (turn?.kind !== "turn" || !game) return false;
  const entry = turn.legal.find(
    (candidate) => candidate.action.kind === "playCard" && codeOf(game, candidate.action.instanceId) === code,
  );
  if (!entry || entry.action.kind !== "playCard" || entry.example.type !== "playCard") return false;
  const payWith = game.players[0]!.hand.filter((id) => !UPGRADE_SET.has(codeOf(game, id)));
  for (let count = 0; count <= payWith.length; count++) {
    await store.dispatch({ ...entry.example, payment: payWith.slice(0, count).map((id) => ({ fromHand: id })) });
    if (!store.state.error) {
      await nextTurn(store);
      return true;
    }
  }
  return false;
}

/** Answers the villain phase: Drax defends the first attack and takes every vengeance counter he is offered. */
async function answerChoices(store: SessionStore): Promise<void> {
  let defended = false;
  for (let guard = 0; guard < 60; guard++) {
    const game = store.state.game;
    const actions = store.state.legal?.actions;
    if (!game || game.outcome || actions?.kind !== "choice") return;
    const { choice } = actions;
    const drax = game.players[0]!.identity.instanceId;
    if (game.pendingChoice?.prompt.kind === "declareDefender") {
      const pick = defended
        ? undefined
        : choice.options.find((option) => "instanceId" in option.ref && option.ref.instanceId === drax);
      if (pick) defended = true;
      await store.resolveChoice(
        pick ? [pick.optionId] : choice.options.slice(0, choice.minSelections).map((o) => o.optionId),
      );
      continue;
    }
    // Drax's response (a vengeance counter after the villain attacks him): trigger it.
    const trigger = choice.options.find(
      (option) => option.ref.kind === "ability" && "instanceId" in option.ref && option.ref.instanceId === drax,
    );
    await store.resolveChoice(
      trigger ? [trigger.optionId] : choice.options.slice(0, choice.minSelections).map((o) => o.optionId),
    );
  }
}

/** Starts the game and plays it forward to Drax's round 2 turn with Indomitable on him. */
export async function startCrowdedHeroGame(store: SessionStore): Promise<void> {
  await store.start(CROWDED_HERO_CONFIG);
  let turn = await nextTurn(store);
  if (!turn) return;
  const flip = turn.legal.find((entry) => entry.action.kind === "changeForm");
  if (flip) await store.dispatch(flip.example);
  for (const code of [DRAX_KNIFE, OTHER_KNIFE, DWI_THEET]) await play(store, code);
  turn = await nextTurn(store);
  const end = turn?.legal.find((entry) => entry.action.kind === "endTurn");
  if (!end) return;
  await store.dispatch(end.example);
  await answerChoices(store);
  turn = await nextTurn(store);
  if (!turn) return;
  await play(store, INDOMITABLE);
}
