/**
 * Issue #1235 (owner ruling B): a resource ability whose own cost failed as it was paid (Grim Resolve's "take 1 damage"
 * prevented) leaves the payment short, and the payer is asked to cover the rest (`spendResources` with `shortfall`).
 * The sheet's title, note, decline label, and Confirm held to a payment the engine says covers it, in English and in
 * Spanish. Built on the engine's own test board (loaded with `import.meta.glob`, as `chosen-x-counted-pick.test.ts`).
 */

import { afterEach, beforeAll, describe, expect, test } from "vitest";
import {
  applyCommand,
  type AbilityDefinition,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PendingChoice,
  type PlayerId,
} from "@mc/engine";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { promptTitleOf } from "./choice-source.js";
import { paymentSheetView } from "./payment-sheet.js";

const MODULES = import.meta.glob(["../../../engine/src/testing/{abilities,fixtures,wave3,scenario}.ts"]);

interface Stub {
  readonly ref: { readonly id: string };
}
interface AbilityKit {
  readonly stubAbility: (id: string, definition: AbilityDefinition) => Stub;
  readonly depsOf: (...abilities: Stub[]) => EngineDeps;
}
interface FixtureKit {
  readonly stubSupport: (spec: { id: string; cost: number; abilities: Stub["ref"][] }) => { id: string };
  readonly stubEvent: (spec: { id: string; cost: number; abilities: Stub["ref"][] }) => { id: string };
  readonly stubResource: (spec: { id: string; icons: number; produces: { energy: number } }) => { id: string };
}
interface GameKit {
  readonly gameAtFirstTurn: (options: { cards: object[]; deps: EngineDeps; deck: string[] }) => GameState;
  readonly playerCardIntoPlay: (state: GameState, card: string) => { state: GameState; id: InstanceId };
  readonly P1: PlayerId;
}
interface ScenarioKit {
  readonly giveCard: (state: GameState, player: PlayerId, card: string) => { state: GameState; id: InstanceId };
}

interface Board {
  readonly game: GameState;
  readonly choice: PendingChoice;
  readonly deps: EngineDeps;
  readonly spare: InstanceId;
}

let board: Board;
beforeAll(async () => {
  const load = async <T>(name: string): Promise<T> => {
    const key = Object.keys(MODULES).find((k) => k.endsWith(`/${name}.ts`));
    if (!key) throw new Error(`no engine testing module ${name}`);
    return (await MODULES[key]!()) as T;
  };
  const { stubAbility, depsOf } = await load<AbilityKit>("abilities");
  const { stubSupport, stubEvent, stubResource } = await load<FixtureKit>("fixtures");
  const { gameAtFirstTurn, playerCardIntoPlay, P1 } = await load<GameKit>("wave3");
  const { giveCard } = await load<ScenarioKit>("scenario");

  /** "Resource: Exhaust this card and take 1 damage → generate a [wild] resource." (Grim Resolve's shape.) */
  const grimResource = stubAbility("sheet-grim.resource", {
    trigger: { kind: "resource" },
    cost: { exhaustSelf: true, damageSelf: 1 },
    generates: { kind: "amount", resource: "wild", amount: { kind: "const", value: 1 } },
    effects: [],
  } satisfies AbilityDefinition);
  /** "Forced Interrupt: when your identity would take damage, prevent all of it." */
  const wall = stubAbility("sheet-wall.interrupt", {
    trigger: {
      kind: "interrupt",
      forced: true,
      on: { on: "dealDamage", targetIs: { categories: ["identity"], controller: "you" } },
    },
    effects: [{ kind: "preventDamage" }],
  } satisfies AbilityDefinition);
  const mark = stubAbility("sheet-mark.action", {
    trigger: { kind: "action" },
    effects: [{ kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 1 } }],
  } satisfies AbilityDefinition);
  const deps = depsOf(grimResource, wall, mark);
  const grimCard = stubSupport({ id: "sheet-grim", cost: 0, abilities: [grimResource.ref] });
  const wallCard = stubSupport({ id: "sheet-wall", cost: 0, abilities: [wall.ref] });
  const event = stubEvent({ id: "sheet-event", cost: 1, abilities: [mark.ref] });
  const spareCard = stubResource({ id: "sheet-spare", icons: 1, produces: { energy: 1 } });
  const cards = [grimCard, wallCard, event, spareCard];

  let state = gameAtFirstTurn({ cards, deps, deck: cards.map((c) => c.id) });
  state = { ...state, players: state.players.map((p) => ({ ...p, hand: [], deck: [...p.hand, ...p.deck] })) };
  const grim = playerCardIntoPlay(state, grimCard.id);
  const walled = playerCardIntoPlay(grim.state, wallCard.id);
  const played = giveCard(walled.state, P1, event.id);
  const spare = giveCard(played.state, P1, spareCard.id);
  const result = applyCommand(
    spare.state,
    {
      type: "playCard",
      playerId: P1,
      cardInstanceId: played.id,
      payment: [{ ability: { instanceId: grim.id, abilityId: grimResource.ref.id as never } }],
      attachToInstanceId: null,
    },
    deps,
  );
  if (!result.ok) throw new Error(result.error.message);
  // Anything asked before the shortfall (an order of forced interrupts) takes its first legal answer.
  let game = result.state;
  for (let i = 0; i < 10; i++) {
    const pending = game.pendingChoice;
    if (!pending || (pending.prompt.kind === "spendResources" && pending.prompt.shortfall)) break;
    const next = applyCommand(
      game,
      {
        type: "resolveChoice",
        playerId: pending.playerId,
        choiceId: pending.choiceId,
        selectedOptionIds: pending.options.slice(0, pending.minSelections).map((o) => o.optionId),
      },
      deps,
    );
    if (!next.ok) throw new Error(next.error.message);
    game = next.state;
  }
  const choice = game.pendingChoice;
  if (!choice || choice.prompt.kind !== "spendResources" || !choice.prompt.shortfall)
    throw new Error("no shortfall payment was asked");
  board = { game, choice, deps, spare: spare.id };
});

afterEach(useEnglish);

const spareOption = (): string => {
  const option = board.choice.options.find((o) => o.optionId === `hand:${board.spare}`);
  if (!option) throw new Error("the spare is not offered");
  return option.optionId;
};
const sheet = (picked: readonly string[]) => paymentSheetView(board.game, board.choice, picked, board.deps)!;

describe("the shortfall payment sheet (#1235)", () => {
  test("title, note and decline label say the payment is short and what declining does", () => {
    const { choice, game, deps } = board;
    expect(promptTitleOf(choice.prompt, deps, choice, game)).toBe("Payment short. Spend 1 more resource?");
    const view = sheet([]);
    expect(view.note).toMatch(/^A resource was not generated\. Pay the rest for .+, or it is not played\.$/);
    expect(view.declineLabel).toBe("Don't play it");
    expect(view).toMatchObject({ canConfirm: false, confirmLabel: "Pay 1 more" });
  });

  test("Confirm is on only for a payment the engine says covers the shortfall", () => {
    expect(sheet([spareOption()])).toMatchObject({ canConfirm: true, confirmLabel: "Pay 1", paid: 1 });
  });

  test("in Spanish", () => {
    useSpanish();
    const { choice, game, deps } = board;
    expect(promptTitleOf(choice.prompt, deps, choice, game)).toBe("Pago insuficiente. ¿Gastar 1 recurso más?");
    const view = sheet([]);
    expect(view.note).toMatch(/^No se generó un recurso\. Paga el resto de .+ o no se juega\.$/);
    expect(view.declineLabel).toBe("No jugarla");
    expect(view.confirmLabel).toBe("Pagar 1 más");
    expect(sheet([spareOption()]).confirmLabel).toBe("Pagar 1");
  });
});
