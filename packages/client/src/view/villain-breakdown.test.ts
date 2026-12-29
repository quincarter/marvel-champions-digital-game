import { afterEach, describe, expect, test } from "vitest";
import { logLine } from "./log-lines.js";
import { POOL_DEPS } from "../content/pool.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { loadCardNames, resetCardNamesForTest } from "./card-names.js";
import { railBodyTells } from "./villain-phase-reveal.js";
import type { WalkthroughBeat } from "./villain-walkthrough.js";
import type { GameEvent } from "@mc/engine";
import type { InstanceId, PlayerId } from "@mc/engine";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { activationHeadline, boostCell, breakdownLineOf, breakdownTotalFirstOf } from "./villain-breakdown.js";
import type { ActivationBeat } from "./villain-walkthrough.js";

describe("boostCell", () => {
  test("one boost card is just the icon total", () => {
    expect(boostCell(1, 2)).toEqual({ label: "BOOST", value: "2" });
    expect(boostCell(0, 0)).toEqual({ label: "BOOST", value: "0" });
  });

  test("two boost cards keep the count out of the label, so the line reads without a stray multiplication", () => {
    const { label, value } = boostCell(2, 0);
    expect(`SCH 2 + ${label} ${value} = THREAT 2`).toBe("SCH 2 + BOOST 0 (2 cards) = THREAT 2");
  });
});

async function table() {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-she-hulk-aggression" }],
    seed: 7,
  });
  return store.state.game!;
}

describe("the activation's headline and breakdown", () => {
  afterEach(() => {
    useEnglish();
    resetCardNamesForTest();
  });

  test("a headline names the hero by the short name, the viewer as you", async () => {
    const game = await table();
    const [spider, shehulk] = game.players;
    const villain = game.villains[0]!.instanceId;
    const attack = (playerId: PlayerId): ActivationBeat => ({
      id: 1,
      kind: "attack",
      enemyInstanceId: villain,
      attackedPlayerId: playerId,
      boosts: [],
      defender: null,
      resolved: null,
    });
    expect(activationHeadline(attack(spider!.playerId), game, shehulk!.playerId)).toBe("Rhino attacks Spider-Man");
    expect(activationHeadline(attack(spider!.playerId), game, spider!.playerId)).toBe("Rhino attacks You");
  });

  test("in Spanish, the headline is the log's own line, so the rail never says it twice (#1560)", async () => {
    const game = await table();
    const [spider, shehulk] = game.players;
    const villain = game.villains[0]!;
    useSpanish();
    await loadCardNames("es", async () => ({ [villain.cardId as string]: "Rinoceronte" }));
    const attack: ActivationBeat = {
      id: 1,
      kind: "attack",
      enemyInstanceId: villain.instanceId,
      attackedPlayerId: spider!.playerId,
      boosts: [],
      defender: null,
      resolved: null,
    };
    const headline = activationHeadline(attack, game, spider!.playerId);
    expect(headline).toBe("Rinoceronte te ataca");
    expect(activationHeadline(attack, game, shehulk!.playerId)).toBe("Rinoceronte ataca a Spider-Man");
    const event = {
      type: "enemyActivated",
      enemyInstanceId: villain.instanceId,
      playerId: spider!.playerId,
      activation: "attack",
    } as GameEvent;
    const text = logLine(event, game, spider!.playerId, POOL_DEPS)!.text;
    const beat = { id: "b", text, pause: null, activation: null } as unknown as WalkthroughBeat;
    expect(railBodyTells({ kind: "happening", headline, text: "" }, beat)).toBe(true);
  });

  test("a scheme's breakdown line says which scheme took the threat", async () => {
    const game = await table();
    const scheme = game.mainScheme.instanceId as InstanceId;
    const activation: ActivationBeat = {
      id: 1,
      kind: "scheme",
      enemyInstanceId: game.villains[0]!.instanceId,
      playerId: game.players[0]!.playerId,
      boosts: [{ instanceId: "b1" as InstanceId, boostIcons: 1, cancelled: null }],
      resolved: { schemeInstanceId: scheme, baseSch: 2, boostIcons: 1, threatBonus: 0, threatPlaced: 3 },
    };
    const line = breakdownLineOf(activation, game)!;
    expect(line).toMatch(/^SCH 2 \+ BOOST 1 = THREAT 3 → .+/);
    expect(breakdownTotalFirstOf(activation, game)).toMatch(/^THREAT 3 → .+ = SCH 2 \+ BOOST 1$/);
    expect(breakdownLineOf({ ...activation, resolved: null }, game)).toBeNull();
    const modded = { ...activation, resolved: { ...activation.resolved!, threatBonus: 1, threatPlaced: 4 } };
    expect(breakdownTotalFirstOf(modded, game)).toMatch(/^THREAT 4 → .+ = SCH 2 \+ BOOST 1 \+ THREAT MOD \+1$/);
  });

  test("an attack's breakdown line has no destination", async () => {
    const game = await table();
    const attack: ActivationBeat = {
      id: 1,
      kind: "attack",
      enemyInstanceId: game.villains[0]!.instanceId,
      attackedPlayerId: game.players[0]!.playerId,
      boosts: [],
      defender: null,
      resolved: {
        targetInstanceId: game.players[0]!.identity.instanceId,
        baseAtk: 2,
        boostIcons: 1,
        defenseReduction: 3,
        damageDealt: 0,
      },
    };
    expect(breakdownLineOf(attack, game)).toBe("BASE 2 + BOOST 1 − DEFENSE 3 = DAMAGE 0");
  });

  test("cut on a phone, the total-first line keeps the damage an interrupt is decided on (#394)", async () => {
    const game = await table();
    const attack: ActivationBeat = {
      id: 1,
      kind: "attack",
      enemyInstanceId: game.villains[0]!.instanceId,
      attackedPlayerId: game.players[0]!.playerId,
      boosts: [{ instanceId: "b1" as InstanceId, boostIcons: 1, cancelled: null }],
      defender: null,
      resolved: {
        targetInstanceId: game.players[0]!.identity.instanceId,
        baseAtk: 2,
        boostIcons: 1,
        defenseReduction: 0,
        damageDealt: 3,
      },
    };
    expect(breakdownTotalFirstOf(attack, game)).toBe("DAMAGE 3 = BASE 2 + BOOST 1 − DEFENSE 0");
    expect(breakdownTotalFirstOf({ ...attack, resolved: null }, game)).toBeNull();
  });
});
