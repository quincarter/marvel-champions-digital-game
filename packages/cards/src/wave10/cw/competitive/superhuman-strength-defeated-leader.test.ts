/**
 * Superhuman Strength (01028, She-Hulk) against a competitive leader its attack defeats (issue #1547).
 *
 * "Forced Response: After She-Hulk attacks, discard Superhuman Strength → stun the attacked enemy." An attacked enemy
 * that is defeated leaves the ability with no valid target, so it does not initiate and the upgrade stays (FFG rulings
 * May 25, 2023 - Ruling 13; May 30, 2023 - Ruling 14 third bullet). A leader defeated during its opponents' hero phase
 * stays in play, defeated, "so it can still be targeted" (MC56 p. 17), and still has room for a stunned card, so the
 * ability's own "not a defeated villain" check is what keeps the stun off it. A villain stage that falls to its next
 * stage is the other case: that character is not defeated, and is stunned (`core/heroes/she-hulk.test.ts`).
 */
import { cardId, type AnyCard, type CardId } from "@mc/content";
import type { EngineDeps, GameState, InstanceId, PlayerId } from "@mc/engine";
import { cardsInPlay } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { firstLegal, inst, patchInstance, playerOf, settle } from "../../../testing/harness.js";
import { driveEventsPicking } from "../../../testing/staging.js";
import { WAVE10_CARDS } from "../../cards.js";
import { WAVE10_DEPS } from "../../testing.js";

vi.setConfig({ testTimeout: 120_000 });

const ENGINE_TESTING = new URL("../../../../../engine/src/testing/", import.meta.url).href;
interface Fixture {
  readonly competitiveGame: (options?: {
    readonly deps?: EngineDeps;
    readonly extraCards?: readonly AnyCard[];
    readonly deck?: readonly CardId[];
  }) => GameState;
}
interface Wave3 {
  readonly playerCardIntoPlay: (
    state: GameState,
    card: CardId,
    player?: PlayerId,
  ) => { readonly state: GameState; readonly id: InstanceId };
}
interface Scenario {
  readonly DEFAULT_DECK: readonly CardId[];
}
const { competitiveGame } = (await import(/* @vite-ignore */ `${ENGINE_TESTING}team.ts`)) as Fixture;
const { playerCardIntoPlay } = (await import(/* @vite-ignore */ `${ENGINE_TESTING}wave3.ts`)) as Wave3;
const { DEFAULT_DECK } = (await import(/* @vite-ignore */ `${ENGINE_TESTING}scenario.ts`)) as Scenario;

const P1 = "p1" as PlayerId;
const SUPERHUMAN_STRENGTH = "01028";
const strengthCard = WAVE10_CARDS.find((card) => (card.id as string) === SUPERHUMAN_STRENGTH)!;
const deps: EngineDeps = WAVE10_DEPS;

describe("Superhuman Strength (01028) when the attack defeats a competitive leader (MC56 p. 17; issue #1547)", () => {
  it("the leader stays in play defeated, is not stunned, and Superhuman Strength is not discarded", () => {
    const game = competitiveGame({
      deps,
      extraCards: [strengthCard],
      deck: [...DEFAULT_DECK, cardId(SUPERHUMAN_STRENGTH)],
    });
    const seated = playerCardIntoPlay(game, cardId(SUPERHUMAN_STRENGTH), P1);
    const strength = seated.id;
    // Team one's enemy leader, at 1 hit point so the attack defeats it in team one's hero phase.
    const leader = seated.state.villains[0]!.instanceId;
    const nearDead = patchInstance(seated.state, leader, { damage: 19 });
    const hero = settle(nearDead, firstLegal, undefined, deps);
    const identity = playerOf(hero, P1).identity.instanceId;
    // The game opens in alter-ego form.
    const formed = driveEventsPicking(deps, hero, firstLegal, { type: "changeForm", playerId: P1 }).state;
    const { state: after } = driveEventsPicking(deps, formed, firstLegal, {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: identity,
      targetInstanceId: leader,
    });

    const fallen = after.villains.find((v) => v.instanceId === leader)!;
    expect(fallen.defeated).toBe(true);
    expect(fallen.defeatedInPlay).toBe(true);
    expect(cardsInPlay(after)).toContain(leader);
    expect(inst(after, leader).statuses.stunned).toBe(0);
    expect(cardsInPlay(after)).toContain(strength);
    expect(playerOf(after, P1).discard).not.toContain(strength);
  });
});
