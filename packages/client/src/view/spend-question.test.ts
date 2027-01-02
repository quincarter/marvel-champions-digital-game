import { cardOf } from "@mc/engine";
import type { ChoiceOption, PendingChoice } from "@mc/engine";
import { beforeAll, describe, expect, it } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startTeamBuildingPayGame } from "../store/dev-team-building-pay-game.js";
import { SessionStore } from "../store/session-store.js";
import { payingForOf } from "./choice-tile-notes.js";
import { cardName } from "./names.js";
import { paymentSheetView } from "./payment-sheet.js";
import { shownSpendChoice, toggleSpendPick } from "./spend-choice.js";
import { spendQuestionOf } from "./spend-question.js";

const OVERPAID_READ = { kind: "var", name: "overpaid.total" };

describe("a payment the game asks for, put on the table", () => {
  const store = new SessionStore(new LocalEngineHost());
  let choice: PendingChoice;
  beforeAll(async () => {
    await startTeamBuildingPayGame(store);
    choice = store.state.game!.pendingChoice!;
  }, 120_000);
  const ask = (selected: readonly string[] = [], asked: PendingChoice = choice) =>
    spendQuestionOf(store.state.game!, asked, shownSpendChoice(asked), selected, "Spend 3?", gameDeps());

  const payingFor = () => ask()!.payment.subject!;

  it("says what overpaying does for a card an effect plays, and when the picks do it (#1827)", () => {
    const game = store.state.game!;
    const deps = gameDeps();
    const played = cardOf(game, ask()!.payment.subject!)!;
    const [ref] = (played as { abilities: readonly { id: string }[] }).abilities;
    // The card the replay plays reads nothing of an overpayment: it is given an ability that does.
    const reading = {
      ...deps,
      abilities: { ...deps.abilities, [ref!.id]: { ...deps.abilities[ref!.id]!, reads: OVERPAID_READ } },
    } as typeof deps;
    const hint = (selected: readonly string[]) =>
      spendQuestionOf(game, choice, shownSpendChoice(choice), selected, "Spend 3?", reading)!.payment.overpayHint;
    expect(ask()!.payment.overpayHint).toBeNull();
    expect(hint([])).toMatchObject({ met: false });
    const all = shownSpendChoice(choice).options.reduce<readonly string[]>(
      (picked, option) => toggleSpendPick(choice, picked, option.optionId),
      [],
    );
    expect(hint(all)).toMatchObject({ met: true });
    expect(hint(all)!.text).toContain("✓ Overpaid by ");
  });

  it("offers each card once, in the hand and in play, with what it adds", () => {
    const { payment, optionIds } = ask()!;
    const shown = shownSpendChoice(choice).options;
    expect([...optionIds.values()]).toEqual(shown.map((option) => option.optionId));
    const exhausted = payment.tableSources.map((source) => [
      cardName(store.state.game!, source.instanceId),
      source.pool.energy + source.pool.physical,
      cardName(store.state.game!, source.exhaustFor!),
    ]);
    expect(exhausted).toEqual(["The Iliad", "Agent 13", "Field Agent"].map((n) => [n, 1, "Organizational Support"]));
    expect([payment.paid, payment.requiredLabel, payment.payReady]).toEqual([0, "3", false]);
    expect(cardName(store.state.game!, payment.subject!)).toBe("Nick Fury");
  });

  it("counts the card that exhausts another, and can be paid once the engine takes the picks", () => {
    const tiles = [...ask()!.optionIds.values()].filter((option) => option.startsWith("exhaust:"));
    const one = toggleSpendPick(choice, [], tiles[0]!);
    expect(ask(one)!.payment).toMatchObject({ paid: 2, payReady: false });
    expect(ask(one)!.payment.spent.size).toBe(2);
    expect(ask(toggleSpendPick(choice, one, tiles[1]!))!.payment).toMatchObject({ paid: 3, payReady: true });
  });

  it("leaves a used Action's cost to the sheet, priced for the card used", () => {
    const game = store.state.game!;
    const used = payingFor();
    const stack = game.stack!.map((frame) =>
      frame.frameId === choice.frameId ? { ...frame, bindings: { "_use.card": [used] } } : frame,
    ) as unknown as typeof game.stack;
    const using = { ...game, stack };
    expect(payingForOf(using, choice)).toBe(used);
    expect(paymentSheetView(using, choice, [], gameDeps())).toBeNull();
    expect(spendQuestionOf(using, choice, shownSpendChoice(choice), [], "Spend 3?", gameDeps())).toBeNull();
  });

  it("leaves to the sheet what its cards could not say", () => {
    const options = [...choice.options];
    const [first] = options;
    const elsewhere = { ...first!, optionId: "hand:x", ref: { kind: "none" as const } };
    const costly = {
      ...first!,
      label: `${first!.label} (take 2 damage)`,
      ref: { ...first!.ref, kind: "ability", abilityId: "x" },
    } as unknown as ChoiceOption;
    expect(ask([], { ...choice, options: [...options, elsewhere] })).toBeNull();
    expect(ask([], { ...choice, options: [...options, { ...first! }] })).toBeNull();
    expect(ask([], { ...choice, options: [costly, ...options.slice(1)] })).toBeNull();
    const typed = { ...choice.prompt, distinctTypes: 2 } as PendingChoice["prompt"];
    expect(ask([], { ...choice, prompt: typed })).toBeNull();
  });

  const asking = (prompt: object) => ask([], { ...choice, prompt: prompt as PendingChoice["prompt"] });

  it("names the types an ability's cost asks for, and leaves an X and a Requirement to the sheet", () => {
    const instanceId = payingFor();
    const cost = { kind: "payForAbility", instanceId, cost: 1 };
    // Black Widow (`core` 01075): "exhaust Black Widow and spend a [mental] resource".
    const typed = asking({ ...cost, abilityId: "01075.black-widow-interrupt" })!.payment;
    expect([typed.requirement.mental, typed.requiredLabel]).toEqual([1, "1"]);
    expect(typed.outstanding).toEqual([{ type: "mental", count: 1 }]);
    // A cost raised above the printed one: the prompt's number no longer says its types.
    expect(asking({ ...cost, abilityId: "01075.black-widow-interrupt", cost: 2 })).toBeNull();
    // Machine Man (`vision` 26022): "spend up to 3 resources".
    expect(asking({ ...cost, abilityId: "26022.machine-man-interrupt", cost: 0 })).toBeNull();
  });

  it("prices a shortfall for the card it is owed on", () => {
    const shortfall = { payingFor: payingFor() };
    expect(asking({ ...choice.prompt, shortfall })!.payment.subject).toBe(shortfall.payingFor);
    expect(asking({ ...choice.prompt, shortfall: { payingFor: null } })!.payment.subject).toBeNull();
  });

  it("waits for a plain spend to be paid: short picks would spend nothing", () => {
    const plain = { ...choice, frameId: null };
    const tiles = [...ask([], plain)!.optionIds.values()].filter((option) => option.startsWith("exhaust:"));
    const one = toggleSpendPick(choice, [], tiles[0]!);
    expect(ask(one, plain)).toMatchObject({ payment: { subject: null, paid: 2, payReady: false } });
    expect(ask(toggleSpendPick(choice, one, tiles[1]!), plain)!.payment).toMatchObject({ paid: 3, payReady: true });
  });
});
