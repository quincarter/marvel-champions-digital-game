/**
 * Issue #1293: Excelsior's [energy] cost paid with Symbiotic Bond alone ("Take 1 damage → generate a [wild]
 * resource"). With a "would take damage" interrupt in hand (Wiggle Room), the payment opens that window before the
 * damage lands, so the table is unchanged when the payment is taken; Confirm must still be live.
 */

import { describe, expect, test } from "vitest";
import { cardId, type CardId } from "@mc/content";
import { PLAYABLE_DEPS as DEPS, playableScenario, playableStarterDeckSetup } from "@mc/cards";
import { firstLegal, settle, type Picker } from "@mc/cards/testing";
import { applyCommand, createGame, type GameState, type InstanceId } from "@mc/engine";
import { paymentSheetView } from "./payment-sheet.js";

const EXCELSIOR = "56045";
const WIGGLE_ROOM = "05005";
const EXCELSIOR_REF = "56045.excelsior-response";
const BOND_REF = "20001a.venom-constant-2";

const ok = (state: GameState, command: Parameters<typeof applyCommand>[1]): GameState => {
  const result = applyCommand(state, command, DEPS);
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
};

/** Venom in hero form against Rhino: Excelsior attached to him, Wiggle Room in his hand. */
function table(): GameState {
  const seat = playableStarterDeckSetup("venom-justice");
  const deck = [cardId(EXCELSIOR), cardId(WIGGLE_ROOM), ...seat.deck.slice(2)] as CardId[];
  const created = createGame(
    { ...playableScenario("rhino", { seed: 1, players: [{ ...seat, deck }] as never }), requireLegalDecks: false },
    DEPS,
  );
  if (!created.ok) throw new Error(created.error.message);
  const ready = settle(created.state, firstLegal, (s) => s.step.phase === "player", DEPS);
  const hero = settle(ok(ready, { type: "changeForm", playerId: "p1" as never }), firstLegal, undefined, DEPS);
  const p1 = hero.players[0]!;
  const venom = p1.identity.instanceId;
  const find = (code: string) =>
    [...p1.deck, ...p1.hand, ...p1.discard].find((id) => hero.instances[id]?.cardId === cardId(code))!;
  const [excelsior, wiggle] = [find(EXCELSIOR), find(WIGGLE_ROOM)];
  const out = (id: InstanceId) => id !== excelsior && id !== wiggle;
  return {
    ...hero,
    players: [
      { ...p1, deck: p1.deck.filter(out), discard: p1.discard.filter(out), hand: [...p1.hand.filter(out), wiggle] },
      ...hero.players.slice(1),
    ],
    instances: {
      ...hero.instances,
      [excelsior]: { ...hero.instances[excelsior]!, faceup: true, controllerId: p1.playerId, attachedTo: venom },
      [venom]: { ...hero.instances[venom]!, attachments: [...hero.instances[venom]!.attachments, excelsior] },
    },
  };
}

describe("issue #1293: a payment of a take-damage resource ability alone", () => {
  test("Symbiotic Bond's [wild] pays Excelsior's [energy]: Confirm is live, though the cost's damage waits on Wiggle Room's window", () => {
    const start = table();
    const venom = start.players[0]!.identity.instanceId;
    let answered = false;
    // Venom defends and takes Excelsior's response; everything else is declined.
    const picker: Picker = (state) => {
      const ids = state.pendingChoice!.options.map((o) => o.optionId as string);
      const defend = ids.find((id) => id === venom);
      if (defend && state.pendingChoice!.prompt.kind === "declareDefender") return [defend];
      const excelsior = ids.find((id) => id.endsWith(EXCELSIOR_REF));
      if (excelsior && !answered) {
        answered = true;
        return [excelsior];
      }
      return firstLegal(state);
    };
    const paying = settle(
      ok(start, { type: "endTurn", playerId: "p1" as never }),
      picker,
      (s) => s.pendingChoice?.prompt.kind === "payForAbility",
      DEPS,
    );
    const choice = paying.pendingChoice!;
    expect(choice.prompt).toMatchObject({ kind: "payForAbility", abilityId: EXCELSIOR_REF, cost: 1 });
    const bond = choice.options.map((o) => o.optionId as string).filter((id) => id.endsWith(`:${BOND_REF}`));
    expect(bond).toHaveLength(1);
    expect(paymentSheetView(paying, choice, bond, DEPS)).toMatchObject({ canConfirm: true, confirmLabel: "Pay 1" });
  });
});
