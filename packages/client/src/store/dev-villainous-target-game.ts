/**
 * The `?screen=board&fixture=villainous-target` dev jump (`scenes/boot-dev-jump.ts`): Elektra (Aggression) against
 * Klaw in round 3 of the game from issue #1414, with Melter and Klaw in play and Elektra ready to make a basic attack.
 * Elektra has villainous, so her attack is given a facedown boost card as it is used (RRG 1.8 "Villainous", p. 47):
 * the attack's target picker must not show what that card will add, only "+ ?". `dev-villainous-target-game.test.ts`
 * proves it.
 *
 * Played forward through the store with the reported game's own setup and commands (its replay), never a state edit.
 */
import { encounterSetId } from "@mc/content";
import type { Command } from "@mc/engine";
import type { SessionConfig } from "../engine/host.js";
import type { SessionStore } from "./session-store.js";

export const VILLAINOUS_TARGET_CONFIG: SessionConfig = {
  scenarioId: "klaw",
  difficulty: "standard",
  players: [{ starterDeckId: "elektra-aggression" }],
  seed: 65794,
  difficultySets: { standard: encounterSetId("standard_iii") },
  tableRules: { sameNameHeroAllyConflict: true },
  outsideFacts: [{ wonPreviousGame: false }],
};

/** The reported game's commands up to Elektra's round-3 basic attack on Melter (its 33rd command). */
export const VILLAINOUS_TARGET_COMMANDS = [
  { type: "resolveChoice", playerId: "p1", choiceId: "c1", selectedOptionIds: [] },
  {
    type: "playCard",
    playerId: "p1",
    cardInstanceId: "i19",
    payment: [{ fromHand: "i22" }, { fromHand: "i29" }, { fromHand: "i10" }, { fromHand: "i43" }],
    attachToInstanceId: null,
  },
  { type: "useAbility", playerId: "p1", cardInstanceId: "i19", abilityId: "63015.shang-chi-action", payment: [] },
  { type: "resolveChoice", playerId: "p1", choiceId: "c2", selectedOptionIds: ["i73"] },
  { type: "useAbility", playerId: "p1", cardInstanceId: "i19", abilityId: "63015.shang-chi-action", payment: [] },
  { type: "resolveChoice", playerId: "p1", choiceId: "c3", selectedOptionIds: ["i73"] },
  { type: "changeForm", playerId: "p1" },
  { type: "resolveChoice", playerId: "p1", choiceId: "c4", selectedOptionIds: ["i3:63001b.ninja-training"] },
  { type: "basicAttack", playerId: "p1", attackerInstanceId: "i19", targetInstanceId: "i73" },
  { type: "basicAttack", playerId: "p1", attackerInstanceId: "i3", targetInstanceId: "i73" },
  { type: "endTurn", playerId: "p1" },
  { type: "resolveChoice", playerId: "p1", choiceId: "c5", selectedOptionIds: [] },
  { type: "resolveChoice", playerId: "p1", choiceId: "c6", selectedOptionIds: ["decline"] },
  { type: "basicAttack", playerId: "p1", attackerInstanceId: "i3", targetInstanceId: "i1" },
  { type: "resolveChoice", playerId: "p1", choiceId: "c7", selectedOptionIds: ["i3:63001a.killer-instinct"] },
  {
    type: "playCard",
    playerId: "p1",
    cardInstanceId: "i20",
    payment: [{ fromHand: "i40" }, { fromHand: "i24" }],
    attachToInstanceId: null,
  },
  { type: "playCard", playerId: "p1", cardInstanceId: "i39", payment: [], attachToInstanceId: null },
  { type: "resolveChoice", playerId: "p1", choiceId: "c8", selectedOptionIds: ["i68"] },
  { type: "basicThwart", playerId: "p1", thwarterInstanceId: "i20", schemeInstanceId: "i69" },
  { type: "useAbility", playerId: "p1", cardInstanceId: "i19", abilityId: "63015.shang-chi-action", payment: [] },
  { type: "resolveChoice", playerId: "p1", choiceId: "c9", selectedOptionIds: ["i1"] },
  { type: "useAbility", playerId: "p1", cardInstanceId: "i19", abilityId: "63015.shang-chi-action", payment: [] },
  { type: "resolveChoice", playerId: "p1", choiceId: "c10", selectedOptionIds: ["i1"] },
  { type: "basicAttack", playerId: "p1", attackerInstanceId: "i19", targetInstanceId: "i1" },
  { type: "endTurn", playerId: "p1" },
  { type: "resolveChoice", playerId: "p1", choiceId: "c11", selectedOptionIds: [] },
  { type: "resolveChoice", playerId: "p1", choiceId: "c12", selectedOptionIds: ["decline"] },
  { type: "useAbility", playerId: "p1", cardInstanceId: "i19", abilityId: "63015.shang-chi-action", payment: [] },
  { type: "resolveChoice", playerId: "p1", choiceId: "c13", selectedOptionIds: ["i76"] },
  { type: "useAbility", playerId: "p1", cardInstanceId: "i19", abilityId: "63015.shang-chi-action", payment: [] },
  { type: "resolveChoice", playerId: "p1", choiceId: "c14", selectedOptionIds: ["i76"] },
  { type: "playCard", playerId: "p1", cardInstanceId: "i31", payment: [{ fromHand: "i13" }], attachToInstanceId: null },
] as unknown as readonly Command[];

/** Starts the game and plays it forward to Elektra's turn, before her basic attack. */
export async function startVillainousTargetGame(store: SessionStore): Promise<void> {
  await store.start(VILLAINOUS_TARGET_CONFIG);
  for (const command of VILLAINOUS_TARGET_COMMANDS) await store.dispatch(command);
}
