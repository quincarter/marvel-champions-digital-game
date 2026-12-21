/**
 * Issue #1538: since FFG's December 4, 2026 ruling (Ruling 4), an amplify icon adds nothing to a boost card its own
 * Boost moves out of the boost resolution (a Ninja card shuffled into the Ninja deck, or given to Elektra facedown).
 * The flip event still reports what the card showed when turned faceup, amplify included, so the engine follows it
 * with `boostAmplifyWithheld` at the count. The log says so, and the walkthrough's boost card shows what it added.
 */
import { describe, expect, test } from "vitest";
import type { GameEvent, GameState, InstanceId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { eventRefs } from "./card-history.js";
import { logLine } from "./log-lines.js";
import { appendWalkthrough, emptyWalkthrough } from "./villain-walkthrough.js";

async function breakout(): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "breakout",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 7,
  });
  return store.state.game!;
}

const withheld = (holder: InstanceId, card: InstanceId, icons: number) =>
  ({ type: "boostAmplifyWithheld", holderInstanceId: holder, instanceId: card, icons }) as const;

describe("issue #1538: an amplify icon a boost card never adds", () => {
  test("the log says the card left before the count and the amplify icons added nothing", async () => {
    const game = await breakout();
    const p1 = game.players[0]!.playerId;
    const enemy = game.villains[0]!.instanceId;
    const card = game.villains[1]!.instanceId;
    const one = logLine(withheld(enemy, card, 1), game, p1, POOL_DEPS);
    expect(one?.voice).toBe("villain");
    expect(one?.text).toMatch(/left .+'s boost cards before the count, so the amplify icon adds nothing to it\.$/);
    // A villainous hero's card reads with its own flip line, in the scenario's voice.
    const hero = game.players[0]!.identity.instanceId;
    expect(logLine(withheld(hero, card, 1), game, p1, POOL_DEPS)?.voice).toBe("scenario");
    expect(logLine(withheld(enemy, card, 2), game, p1, POOL_DEPS)?.text).toMatch(
      /so the 2 amplify icons add nothing to it\.$/,
    );
  });

  test("the walkthrough's boost card shows the icons it added, not the ones its flip showed", async () => {
    const game = await breakout();
    const p1 = game.players[0]!.playerId;
    const enemy = game.villains[0]!.instanceId;
    const card = game.villains[1]!.instanceId;
    const other = game.villains[2]!.instanceId;
    const scheme = game.mainScheme.instanceId;
    const events = [
      { type: "stepChanged", from: game.step, to: { phase: "villain", kind: "enemyActivations" } },
      { type: "enemyActivated", enemyInstanceId: enemy, playerId: p1, activation: "scheme" },
      { type: "boostCardFlipped", enemyInstanceId: enemy, instanceId: card, boostIcons: 1 },
      { type: "boostCardFlipped", enemyInstanceId: enemy, instanceId: other, boostIcons: 2 },
      // Only the card its Boost moved away loses its amplify icon; one for another holder changes nothing here.
      withheld(enemy, card, 1),
      withheld(game.villains[1]!.instanceId, other, 1),
      {
        type: "schemeResolved",
        enemyInstanceId: enemy,
        schemeInstanceId: scheme,
        baseSch: 2,
        boostIcons: 2,
        threatBonus: 0,
        threatPlaced: 4,
      },
    ] as unknown as GameEvent[];
    const walkthrough = appendWalkthrough(emptyWalkthrough(1), events, game, p1, POOL_DEPS);
    const beats = walkthrough.steps.flatMap((step) => step.beats);
    const flipped = beats.find((beat) => beat.eventType === "boostCardFlipped")!;
    expect(flipped.activation).toMatchObject({ boosts: [{ instanceId: card, boostIcons: 1 }] });
    const settled = beats.find((beat) => beat.eventType === "schemeResolved")!;
    expect(settled.activation?.boosts).toEqual([
      { instanceId: card, boostIcons: 0, cancelled: null },
      { instanceId: other, boostIcons: 2, cancelled: null },
    ]);
  });

  test("the card's own history and its holder's list the event", () => {
    const [enemy, card] = ["i1", "i2"] as InstanceId[];
    expect(eventRefs(withheld(enemy!, card!, 1))).toEqual([enemy, card]);
  });
});
