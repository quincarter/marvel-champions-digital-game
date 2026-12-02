/**
 * Giant Wasp's divided basic attack is ONE attack occurrence with per-target outcomes (issue #1012 decision A, issue
 * #1135 item 8; FAQ "Wasp (#1C)", RRG 1.8 p. 61). "After you attack" (Compact Darts, 27182a: "Hero Response: After
 * your hero attacks, remove 1 dart counter from here -> deal 1 damage to an enemy") is heard once for the whole
 * divided attack, not once per target. "After you attack and defeat an enemy" (Moment of Triumph, 12030) reads each
 * share's own result and is heard per enemy. Patterns naming the attacked enemy in the engine are in
 * `packages/engine/src/divided-basic-attack.test.ts`.
 */
import { cardId } from "@mc/content";
import { createGame, type GameSetupConfig, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import {
  firstLegal,
  identityOf,
  inst,
  instancesOf,
  moveToHand,
  P1,
  patchInstance,
  runWith,
  settle,
} from "../../testing/harness.js";
import { withForm } from "../../testing/staging.js";
import { forceMinionIntoPlay } from "../../wave1/thor/testing.js";
import { WAVE9_DEPS } from "../../wave9/index.js";

import { wave2Scenario, wave2StarterDeckSetup } from "../setup.js";

const DARTS = "27182a.compact-darts-response";
const TRIUMPH = "12030.moment-of-triumph-response";

function table(extraCode: string) {
  // One copy: a response event is played from the hand (it is gone after answering); Compact Darts sets up in play.
  const copies = [extraCode];
  const base = wave2StarterDeckSetup("wsp-aggression");
  const config = {
    ...wave2Scenario("rhino", {
      seed: 2026,
      players: [
        {
          identityCardId: base.identityCardId,
          deck: [...base.deck, ...copies],
          ...(base.aspects ? { aspects: base.aspects } : {}),
        },
      ],
    }),
    requireLegalDecks: false,
  };
  const formed = withForm(startGame(config), { heroForm: 1 });
  const start = extraCode === "27182a" ? formed : moveToHand(formed, P1, ...copies).state;
  const [first, second] = instancesOf(start, "01101") as [InstanceId, InstanceId];
  return { start, first, second };
}

/** Divided attack (`shares`: first 1 / second 3 etc. as the command's own split); counts offers of `abilityId`. */
function attack(state: GameState, first: InstanceId, second: InstanceId, split: readonly [number, number], id: string) {
  let offers = 0;
  const seen: { readonly first: number; readonly second: number }[] = [];
  const after = settle(
    runWith(WAVE9_DEPS, state, {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: identityOf(state),
      targetInstanceId: first,
      divide: [
        { targetInstanceId: first, amount: split[0] },
        { targetInstanceId: second, amount: split[1] },
      ],
    }),
    (s: GameState) => {
      const hit = s.pendingChoice?.options.find((o) => o.optionId.endsWith(id));
      if (hit) {
        offers++;
        seen.push({ first: damageIfInPlay(s, first), second: damageIfInPlay(s, second) });
        return [hit.optionId];
      }
      return firstLegal(s);
    },
    undefined,
    WAVE9_DEPS,
  );
  return { after, offers: () => offers, seen };
}

/** A minion's damage, or -1 once it has left play (defeated). */
const damageIfInPlay = (state: GameState, id: InstanceId): number =>
  state.players[0]!.playArea.includes(id) ? inst(state, id).damage : -1;

describe("Giant Wasp's divided basic attack is one attack for 'after you attack' (#1135, #1012 A)", () => {
  it("Compact Darts' 'after your hero attacks' response is offered once for a two-target divided attack", () => {
    const { start, first, second } = table("27182a");
    const darts = Object.entries(start.instances).find(([, i]) => i?.cardId === cardId("27182a"))?.[0] as InstanceId;
    const loaded = patchInstance(start, darts, { counters: { dart: 3 } });
    const state = forceMinionIntoPlay(forceMinionIntoPlay(loaded, first, P1), second, P1);
    const run = attack(state, first, second, [1, 1], DARTS);
    expect(run.offers()).toBe(1);
    expect(inst(run.after, darts).counters.dart).toBe(2);
  });

  // Codex review of #1136 (rules expert): the attack's damage is simultaneous (FAQ "Wasp (#1C)", p. 61), and "after your
  // hero attacks" resolves once the attack has resolved (RRG 1.8 "Attack (Player Ability Type)", p. 10, step 8), so
  // Compact Darts cannot strike the second share's enemy before Wasp's own damage reaches it.
  it("Compact Darts is offered only after both shares' damage has been dealt", () => {
    const { start, first, second } = table("27182a");
    const darts = Object.entries(start.instances).find(([, i]) => i?.cardId === cardId("27182a"))?.[0] as InstanceId;
    const loaded = patchInstance(start, darts, { counters: { dart: 3 } });
    const state = forceMinionIntoPlay(forceMinionIntoPlay(loaded, first, P1), second, P1);
    const run = attack(state, first, second, [1, 1], DARTS);
    // Old code: offered after the first share, with the second minion still at 0 damage.
    expect(run.seen).toEqual([{ first: 1, second: 1 }]);
  });

  it("Moment of Triumph is offered for a defeat on the second share (1 + 1, the second at 2 of 3 damage), once", () => {
    const { start, first, second } = table("12030");
    const state = patchInstance(forceMinionIntoPlay(forceMinionIntoPlay(start, first, P1), second, P1), second, {
      damage: 2,
    });
    const run = attack(state, first, second, [1, 1], TRIUMPH);
    expect(run.after.players[0]!.playArea).not.toContain(second);
    expect(run.offers()).toBe(1);
    // Offered once the whole attack has resolved: the first minion has its share too.
    expect(run.seen).toEqual([{ first: 1, second: -1 }]);
  });
});

function startGame(config: GameSetupConfig): GameState {
  const created = createGame(config, WAVE9_DEPS);
  if (!created.ok) throw new Error(`setup failed: ${created.error.message}`);
  return settle(created.state, firstLegal, (s) => s.step.phase === "player", WAVE9_DEPS);
}
