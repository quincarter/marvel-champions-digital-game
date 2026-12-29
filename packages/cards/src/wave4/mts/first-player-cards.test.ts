/**
 * Cards of this box tied to the first player follow the token when it passes. FFG (Alex, `docs/rulings/rrg-1-0-to-1-4/
 * 10-expansion-card-questions-part-2.md`) on Black Swan and Garm: "both of them will be constantly checking who the
 * first player is, and are intended to move when the first player marker does."
 */
import { THOR_STARTER_DECKS } from "@mc/content";
import { characterProfile, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import {
  endTurn,
  firstLegal,
  identityOf,
  inst,
  instancesOf,
  moveToHand,
  P1,
  P2,
  patchInstance,
  payWith,
  picking,
  play,
  playerOf,
  settle,
  toHero,
} from "../../testing/harness.js";
import { WAVE4_DEPS } from "../index.js";
import { runWave4, startWave4Game } from "../testing.js";
import { spectrumScenario } from "./support.js";

const twoPlayerHela = (): GameState =>
  startWave4Game(spectrumScenario("hela", { seed: 5, extraPlayers: [{ starterDeckId: "adam-warlock-all-aspects" }] }));

/** Both players end their turns; the villain phase passes the first player token to player 2. */
const nextRound = (state: GameState): GameState =>
  [P1, P2].reduce((s, player) => settle(runWave4(s, endTurn(player)), firstLegal, undefined, WAVE4_DEPS), state);

describe("Garm (21143) engages the first player", () => {
  it("engages player 2 when the first player token passes to them, keeping his damage and tough status card", () => {
    const start = twoPlayerHela();
    const garm: InstanceId = instancesOf(start, "21143")[0]!;
    expect(inst(start, garm).engagedWith).toBe(P1);
    const after = nextRound(start);
    expect(after.outcome).toBeNull();
    expect(after.firstPlayerId).toBe(P2);
    expect(inst(after, garm).engagedWith).toBe(P2);
    expect(playerOf(after, P2).playArea).toContain(garm);
    expect(playerOf(after, P1).playArea).not.toContain(garm);
    expect(inst(after, garm).statuses.tough).toBe(inst(start, garm).statuses.tough);
  });

  it("still leaves the defeated first player for the next one, engaged with them once", () => {
    const start = twoPlayerHela();
    const garm = instancesOf(start, "21143")[0]!;
    const hero = settle(runWave4(start, toHero()), firstLegal, undefined, WAVE4_DEPS);
    const identity = identityOf(hero, P1);
    const nearlyOut = patchInstance(hero, identity, {
      damage: characterProfile(hero, identity, WAVE4_DEPS)!.maxHp - 1,
    });
    const after = nextRound(nearlyOut);
    expect(playerOf(after, P1).eliminated).toBe(true);
    expect(inst(after, garm).engagedWith).toBe(P2);
    expect(playerOf(after, P2).playArea.filter((id) => id === garm)).toHaveLength(1);
  });

  // FFG (Alex, `docs/rulings/rrg-1-0-to-1-4/35-mad-titans-shadow.md`): "Thor can play 'Get Over Here!' to deal 1 damage
  // to and momentarily engage Garm, during which Thor could draw 2 cards … but Garm would immediately engage the first
  // player again because of its constant ability."
  it("engages Thor for a moment through 'Get Over Here!', so 'Have at Thee' draws 2, then the first player again", () => {
    const thor = THOR_STARTER_DECKS[0]!;
    const start = startWave4Game(
      spectrumScenario("hela", {
        seed: 5,
        extraPlayers: [
          {
            identityCardId: thor.identityCardId,
            aspects: thor.aspects,
            deck: thor.cards.flatMap(({ cardId, quantity }) => Array.from({ length: quantity }, () => cardId)),
          },
        ],
      }),
    );
    const garm = instancesOf(start, "21143")[0]!;
    // Player 1's turn ends first, so it is Thor's turn.
    const thorsTurn = settle(runWave4(start, endTurn(P1)), firstLegal, undefined, WAVE4_DEPS);
    const given = moveToHand(thorsTurn, P2, "06014", "06009"); // Get Over Here!, Mjolnir (which gives Thor AERIAL)
    const [getOverHere, mjolnir] = given.ids as [InstanceId, InstanceId];
    const hero = runWave4(given.state, toHero(P2));
    const armed = settle(
      runWave4(hero, play(P2, mjolnir, payWith(hero, P2, 1, [mjolnir, getOverHere]))),
      firstLegal,
      undefined,
      WAVE4_DEPS,
    );
    const handBefore = playerOf(armed, P2).hand.length;
    const haveAtThee = `${identityOf(armed, P2)}:06001a.have-at-thee`;
    const after = settle(
      runWave4(armed, play(P2, getOverHere, [])),
      (state) => (state.pendingChoice?.prompt.kind === "chooseTarget" ? [garm] : picking(haveAtThee)(state)),
      undefined,
      WAVE4_DEPS,
    );
    expect(playerOf(after, P2).hand.length).toBe(handBefore - 1 + 2);
    expect(after.firstPlayerId).toBe(P1);
    expect(inst(after, garm).engagedWith).toBe(P1);
  });
});
