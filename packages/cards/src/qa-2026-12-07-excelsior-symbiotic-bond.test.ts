/**
 * Issue #1293: Venom defends against an enemy attack with Excelsior (56045, "Response: After your hero defends against
 * an enemy attack, spend an [energy] resource → deal 2 damage to an enemy") attached, and pays the [energy] with
 * Symbiotic Bond alone (20001a, "Resource: Take 1 damage → generate a [wild] resource. (Limit once per phase.)"). A
 * [wild] resource pays an [energy] cost (RRG 1.8 "Wild Resource", p. 48), so the response resolves: Venom takes the
 * cost's 1 damage and the enemy takes 2. The engine takes this payment; the bug was the client's payment sheet, which
 * judged a payment taken only by a changed table (`packages/client/src/view/payment-sheet-resource-ability.test.ts`).
 */

import { cardId, type CardId } from "@mc/content";
import { activeVillain, createGame, legalActions, type GameState } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { PLAYABLE_DEPS as DEPS, playableScenario } from "./playable/index.js";
import {
  endTurn,
  firstLegal,
  identityOf,
  inst,
  P1,
  runWith,
  settle,
  stackEncounterDeck,
  toHero,
  type Picker,
} from "./testing/harness.js";
import { driveEventsPicking } from "./testing/staging.js";
import { VENOM_SEAT } from "./wave3/vnm/support.js";
import { stagedInPlay } from "./wave10/testing.js";

vi.setConfig({ testTimeout: 120_000 });

const EXCELSIOR = "56045";
const EXCELSIOR_REF = "56045.excelsior-response";
const BOND_REF = "20001a.venom-constant-2";
const ADVANCE = "01186"; // Core treachery, boost 0: "The villain schemes"

/** Venom in hero form against Rhino, Excelsior attached, an empty hand, two Advance cards on the encounter deck. */
function table(): GameState {
  const deck = [cardId(EXCELSIOR), ...VENOM_SEAT.deck.slice(1)] as CardId[];
  const scenario = playableScenario("rhino", { seed: 39520, players: [{ ...VENOM_SEAT, deck }] as never });
  const created = createGame({ ...scenario, requireLegalDecks: false }, DEPS);
  if (!created.ok) throw new Error(created.error.message);
  const ready = settle(created.state, firstLegal, (s) => s.step.phase === "player", DEPS);
  const hero = driveEventsPicking(DEPS, ready, firstLegal, toHero(P1)).state;
  const attached = stagedInPlay(hero, EXCELSIOR, { attach: true }).state;
  const emptied: GameState = {
    ...attached,
    players: attached.players.map((p) =>
      p.playerId === P1 ? { ...p, hand: [], discard: [...p.discard, ...p.hand] } : p,
    ),
  };
  return stackEncounterDeck(emptied, ADVANCE, ADVANCE);
}

describe("issue #1293: Excelsior's [energy] cost paid by Symbiotic Bond's [wild]", () => {
  it("is offered, and the response resolves: Venom takes 1 damage, Rhino takes 2", () => {
    const start = table();
    const venom = identityOf(start);
    const rhino = activeVillain(start).instanceId;
    const seen = { offered: false, bondOption: false, paid: false, legalBond: false };
    let respond = true;
    const picker: Picker = (state) => {
      const choice = state.pendingChoice!;
      const ids = choice.options.map((o) => o.optionId as string);
      if (choice.prompt.kind === "payForAbility" && choice.prompt.abilityId === (EXCELSIOR_REF as never)) {
        const bond = ids.filter((id) => id.endsWith(`:${BOND_REF}`));
        seen.bondOption = bond.length > 0;
        const actions = legalActions(state, P1, DEPS);
        seen.legalBond = JSON.stringify(actions).includes(BOND_REF);
        seen.paid = true;
        return bond.slice(0, 1);
      }
      const venomDefends = ids.find((id) => id === venom || id.endsWith(venom));
      if (venomDefends && choice.prompt.kind !== "chooseTriggers") return [venomDefends];
      const excelsior = ids.find((id) => id.endsWith(EXCELSIOR_REF));
      if (excelsior && respond) {
        seen.offered = true;
        respond = false;
        return [excelsior];
      }
      return firstLegal(state);
    };
    const before = { venom: inst(start, venom).damage, rhino: inst(start, rhino).damage };
    const after = settle(runWith(DEPS, start, endTurn(P1)), picker, (s) => s.step.phase === "player", DEPS);
    expect(seen.offered).toBe(true);
    expect(seen.paid).toBe(true);
    expect(seen.bondOption).toBe(true);
    expect(seen.legalBond).toBe(true);
    // Rhino's attack was defended (Venom DEF 2 against ATK 2 in standard: no damage from it), so only the cost's 1.
    expect(inst(after, venom).damage).toBe(before.venom + 1);
    expect(inst(after, rhino).damage).toBe(before.rhino + 2);
  });
});
