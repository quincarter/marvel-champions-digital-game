/**
 * The either/or branch and "up to N counters" prompt, against a real cycle 2 game.
 *
 * The Grand Collection 1B (`gmw` 16073b), Infiltrate the Museum's own main scheme stage, prints its either/or cost
 * ("Choose to either exhaust your hero or spend 2 resources of any type →") and is live from turn one: its Setup
 * already put a card from each player's deck into The Collection (`packages/cards/src/wave3/gmw/museum.ts`), so
 * both branches are legal without any further setup.
 */

import { beforeEach, describe, expect, test } from "vitest";
import type { AbilityId } from "@mc/content";
import type { GameState, LegalAction, PlayerId } from "@mc/engine";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import type { SessionConfig } from "../engine/host.js";
import { POOL_DEPS } from "../content/pool.js";
import { inLanguage, t } from "../i18n/translate.js";
import {
  costChoicePromptFor,
  costChoiceTitle,
  costCountsMode,
  costCountValues,
  stepperMove,
  stepperStart,
  describeCost,
  impliedCostSelection,
  mergedCostSelection,
  type CostChoicePrompt,
} from "./cost-choice-model.js";
import { COUNT_BUTTON_LIMIT } from "./quick-numbers.js";

const ROCKET_VS_BADOON: SessionConfig = {
  scenarioId: "infiltrate-the-museum",
  difficulty: "standard",
  players: [{ starterDeckId: "rocket-raccoon-aggression" }],
  seed: 3,
};

let store: SessionStore;
let state: GameState;
let me: PlayerId;

async function intoTurn(): Promise<void> {
  store = new SessionStore(new LocalEngineHost());
  await store.start(ROCKET_VS_BADOON);
  for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions as {
      choice: { options: readonly { optionId: string }[]; minSelections: number };
    };
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
  const legal = store.state.legal?.actions;
  if (legal?.kind === "turn") {
    const flip = legal.legal.find((entry) => entry.action.kind === "changeForm");
    if (flip) await store.dispatch(flip.example);
  }
  state = store.state.game!;
  me = store.state.perspectiveId!;
}

function grandCollectionAction(): LegalAction {
  const legal = store.state.legal!.actions;
  if (legal.kind !== "turn") throw new Error("expected a turn");
  const entry = legal.legal.find(
    (candidate) =>
      candidate.action.kind === "useAbility" && candidate.action.abilityId === "16073b.the-grand-collection-action",
  );
  if (!entry) throw new Error("expected The Grand Collection's either/or action to be legal turn one");
  return entry;
}

describe("cost-choice mode: an either/or branch (The Grand Collection)", () => {
  beforeEach(intoTurn);

  test("both branches are offered, each with its own plain-language label", () => {
    void me;
    const entry = grandCollectionAction();
    expect(entry.costBranches).toEqual([0, 1]);
    const prompt = costChoicePromptFor(state, POOL_DEPS, entry);
    expect(prompt).toEqual({
      kind: "branch",
      options: [
        { branch: 0, label: "exhaust your hero" },
        { branch: 1, label: "spend 2 resources of any type" },
      ],
    });
  });

  test("an ordinary action with no either/or cost prompts nothing", () => {
    const legal = store.state.legal!.actions;
    if (legal.kind !== "turn") throw new Error("expected a turn");
    const basic = legal.legal.find(
      (entry) => entry.action.kind === "basicAttack" || entry.action.kind === "basicThwart",
    );
    if (!basic) return; // Nothing to pose the negative case with this seed; not this test's concern.
    expect(costChoicePromptFor(state, POOL_DEPS, basic)).toBeNull();
  });

  test("a single payable branch is not a real choice, and prompts nothing", () => {
    const entry = grandCollectionAction();
    const oneBranch: LegalAction = { ...entry, costBranches: [0] };
    expect(costChoicePromptFor(state, POOL_DEPS, oneBranch)).toBeNull();
  });
});

describe("cost-choice mode: an 'up to N' counter cost (We Are Groot)", () => {
  beforeEach(intoTurn);

  // We Are Groot (`gmw` 16006) needs Groot himself in play with growth counters on him, which this seed's opening
  // turn does not reach — so this exercises the prompt shape directly against the real ability id and a synthetic
  // `LegalAction`, the same way `discard-choice-model.test.ts`'s own narrower cases do when the full scenario state
  // is not worth driving to. `costChoicePromptFor` reads a `useAbility` cost straight off the registry (no card
  // lookup for that action kind), so this is exactly the prompt the real thing would show once the cost is legal.
  test("the counter range is offered with the printed counter's own name", () => {
    const base = grandCollectionAction();
    if (base.action.kind !== "useAbility") throw new Error("expected a useAbility action");
    const { costBranches: _dropped, ...rest } = base;
    const groot: LegalAction = {
      ...rest,
      action: {
        kind: "useAbility",
        instanceId: base.action.instanceId,
        abilityId: "16006.we-are-groot-action" as AbilityId,
      },
      costCounters: { min: 1, max: 4 },
    };
    const prompt = costChoicePromptFor(state, POOL_DEPS, groot);
    expect(prompt).toEqual({ kind: "counters", min: 1, max: 4, label: "growth" });
  });

  // Issue #856: "How many chi?" read as a caption over Power Man's (`mts` 21012) count, and the player never pressed one.
  test("the bar asks what the number is for", () => {
    expect(costChoiceTitle({ kind: "counters", min: 1, max: 2, label: "chi" })).toBe("Remove how many chi counters?");
    expect(costChoiceTitle({ kind: "counters", min: 1, max: 4, label: "counters" })).toBe("Remove how many counters?");
    expect(costChoiceTitle({ kind: "counters", min: 0, max: 30, label: "allPurpose" })).toBe(
      "Remove how many all-purpose counters?",
    );
    expect(costChoiceTitle({ kind: "branch", options: [] })).toBe("Pick how to pay →");
  });

  test("a fixed count (min === max) is not a real choice, and prompts nothing", () => {
    const base = grandCollectionAction();
    const { costBranches: _dropped, ...rest } = base;
    const fixed: LegalAction = { ...rest, costCounters: { min: 4, max: 4 } };
    expect(costChoicePromptFor(state, POOL_DEPS, fixed)).toBeNull();
  });

  // #1172: a cost's X ("deal X damage to a character you control →") is the player's to choose, never the engine's
  // default smallest, whenever more than one X can be paid.
  test("a cost's X is asked when more than one can be paid, and only then", () => {
    const { costBranches: _dropped, ...rest } = grandCollectionAction();
    const prompt = costChoicePromptFor(state, POOL_DEPS, { ...rest, costX: [1, 2, 3] });
    expect(prompt).toEqual({ kind: "counters", min: 1, max: 3, label: "X", selects: "x", values: [1, 2, 3] });
    expect(costChoiceTitle(prompt!)).toBe("Choose X");
    expect(costChoicePromptFor(state, POOL_DEPS, { ...rest, costX: [2] })).toBeNull();
  });

  test("only the payable X values are offered when the list has gaps", () => {
    const { costBranches: _dropped, ...rest } = grandCollectionAction();
    const prompt = costChoicePromptFor(state, POOL_DEPS, { ...rest, costX: [1, 3, 4] });
    expect(prompt).toMatchObject({ kind: "counters", min: 1, max: 4, values: [1, 3, 4] });
    expect(costCountValues(prompt as Extract<CostChoicePrompt, { kind: "counters" }>)).toEqual([1, 3, 4]);
  });
});

describe("cost-choice mode: a compound cost is asked one answer at a time", () => {
  beforeEach(intoTurn);

  test("branch, then counters, then X; each answered prompt is skipped, and none is left at the end", () => {
    const base = grandCollectionAction();
    if (base.action.kind !== "useAbility") throw new Error("expected a useAbility action");
    // We Are Groot's "up to N growth counters" cost, given two payable branches and an X list.
    const entry: LegalAction = {
      ...base,
      action: { ...base.action, abilityId: "16006.we-are-groot-action" as AbilityId },
      costBranches: [0, 1],
      costCounters: { min: 0, max: 3 },
      costX: [1, 2, 3],
    };
    expect(costChoicePromptFor(state, POOL_DEPS, entry)?.kind).toBe("branch");
    const afterBranch = costChoicePromptFor(state, POOL_DEPS, entry, { branch: 1 });
    expect(afterBranch).toMatchObject({ kind: "counters", min: 0, max: 3, label: "growth" });
    expect((afterBranch as { selects?: string }).selects).toBeUndefined();
    const afterCounters = costChoicePromptFor(state, POOL_DEPS, entry, { branch: 1, counters: 2 });
    expect(afterCounters).toMatchObject({ kind: "counters", selects: "x", values: [1, 2, 3] });
    expect(costChoicePromptFor(state, POOL_DEPS, entry, { branch: 1, counters: 2, x: 3 })).toBeNull();
  });

  // Review of PR #1204: a chooseX written inside an either/or branch (`LegalAction.costXByBranch`) is asked after the
  // branch, from that branch's own list, and sent with the branch.
  test("X in branch 2 only: none after branch 1, [1,2,3] after branch 2, and the selection carries both", () => {
    const entry: LegalAction = { ...grandCollectionAction(), costXByBranch: [undefined, [1, 2, 3]] };
    expect(costChoicePromptFor(state, POOL_DEPS, entry)?.kind).toBe("branch");
    expect(costChoicePromptFor(state, POOL_DEPS, entry, { branch: 0 })).toBeNull();
    const afterBranch = costChoicePromptFor(state, POOL_DEPS, entry, { branch: 1 });
    expect(afterBranch).toMatchObject({ kind: "counters", selects: "x", values: [1, 2, 3] });
    expect(costChoicePromptFor(state, POOL_DEPS, entry, { branch: 1, x: 2 })).toBeNull();
    expect(mergedCostSelection(entry, { branch: 1, x: 2 })).toEqual({ branch: 1, x: 2 });
  });

  test("each branch offers its own X list, and a one-value list is not asked", () => {
    const entry: LegalAction = {
      ...grandCollectionAction(),
      costXByBranch: [
        [1, 2],
        [2, 3, 4],
      ],
    };
    expect(costChoicePromptFor(state, POOL_DEPS, entry, { branch: 0 })).toMatchObject({ values: [1, 2] });
    expect(costChoicePromptFor(state, POOL_DEPS, entry, { branch: 1 })).toMatchObject({ values: [2, 3, 4] });
    const single: LegalAction = { ...entry, costXByBranch: [[2], [2, 3, 4]] };
    expect(costChoicePromptFor(state, POOL_DEPS, single, { branch: 0 })).toBeNull();
  });

  test("a branch with an X list asks it on the one payable branch too, ahead of the cost's own costX", () => {
    const entry: LegalAction = {
      ...grandCollectionAction(),
      costBranches: [1],
      costX: [9],
      costXByBranch: [undefined, [1, 2]],
    };
    expect(costChoicePromptFor(state, POOL_DEPS, entry)).toMatchObject({ values: [1, 2] });
  });

  test("an either cost with its own outer X: the branch is asked first, then that branch's list, nothing implied", () => {
    const entry: LegalAction = {
      ...grandCollectionAction(),
      costBranches: [0, 1],
      costX: [1, 2, 3],
      costXByBranch: [
        [1, 2, 3],
        [2, 3],
      ],
    };
    expect(costChoicePromptFor(state, POOL_DEPS, entry)?.kind).toBe("branch");
    expect(costChoicePromptFor(state, POOL_DEPS, entry, { branch: 1 })).toMatchObject({ selects: "x", values: [2, 3] });
    expect(mergedCostSelection(entry)).toBeUndefined();
    const lone: LegalAction = { ...entry, costX: [2], costXByBranch: [[2], [2, 3]] };
    expect(mergedCostSelection(lone)).toBeUndefined();
    expect(mergedCostSelection(lone, { branch: 0 })).toEqual({ branch: 0, x: 2 });
  });

  test("a branch with no counter removal asks no count, though costCounters spans every branch", () => {
    const entry: LegalAction = { ...grandCollectionAction(), costCounters: { min: 0, max: 3 }, costX: [1, 2] };
    // Grand Collection's branches (exhaust your hero; spend 2 resources) remove no counters: straight to X.
    expect(costChoicePromptFor(state, POOL_DEPS, entry, { branch: 1 })).toMatchObject({ selects: "x" });
    expect(costChoicePromptFor(state, POOL_DEPS, entry, { branch: 1, x: 1 })).toBeNull();
  });
});

/**
 * `describeCost`'s own `discardFromDeck` phrasing (line ~72's own bug report): a plain number renders as a number,
 * not `[object Object]`; a `ValueSpec` count (Shield Spell, `mts` 21061: `eventAmount`; Aunt May & Uncle Ben, `spdr`
 * 31007: `ifElse(isAlterEgo(), 3, 2)`) resolves to the real number when there's a game to resolve it against, and
 * otherwise falls back to a readable phrase instead of stringifying the `ValueSpec` object.
 */
describe("describeCost: discardFromDeck", () => {
  beforeEach(intoTurn);

  test("a plain number renders as a number", () => {
    expect(describeCost({ discardFromDeck: 2 })).toBe("discard the top 2 cards of your deck");
    // Entrapment 61024: "change to hero form and discard this card →".
    expect(describeCost({ changeForm: "hero", discardSelf: true })).toBe("change to hero form, discard this card");
    expect(describeCost({ changeForm: "alterEgo" })).toBe("change to alter-ego form");
    expect(describeCost({ discardFromDeck: 1 })).toBe("discard the top 1 card of your deck");
  });

  test("a ValueSpec with no game to resolve against reads the printed alter-ego shape instead of '[object Object]'", () => {
    const ifElseThreeInAlterEgo = describeCost({
      discardFromDeck: {
        kind: "conditional",
        if: { kind: "form", player: { kind: "controller" }, form: "alterEgo" },
        then: { kind: "const", value: 3 },
        else: { kind: "const", value: 2 },
      },
    });
    expect(ifElseThreeInAlterEgo).toBe("discard the top 2 (3 in alter-ego) cards of your deck");
    expect(ifElseThreeInAlterEgo).not.toContain("[object Object]");
  });

  test("a counter amount read from the board (4K Digital Camcorder, jj 61009) reads as X, never '[object Object]'", () => {
    const camcorderLike = describeCost({
      spendCounters: { counterType: "evidence", amount: { kind: "remainingHp", of: { kind: "slot", slot: "minion" } } },
    });
    expect(camcorderLike).toBe("remove X evidence counters");
    expect(describeCost({ spendCounters: { counterType: "evidence", amount: 2 } })).toBe("remove 2 evidence counters");
  });

  test("eventAmount (Shield Spell, mts 21061) has no event to size itself from here, and reads as a phrase, never '[object Object]'", () => {
    const shieldSpellLike = describeCost({ discardFromDeck: { kind: "eventAmount" } });
    expect(shieldSpellLike).not.toContain("[object Object]");
    expect(shieldSpellLike).toBe("discard however many cards it takes of your deck");
  });

  test("a ValueSpec resolves to the real number against a real game (Aunt May & Uncle Ben's own shape)", () => {
    const me1 = state.players.find((player) => player.playerId === me)!;
    const cost = {
      discardFromDeck: {
        kind: "conditional" as const,
        if: { kind: "form" as const, player: { kind: "controller" as const }, form: "alterEgo" as const },
        then: { kind: "const" as const, value: 3 },
        else: { kind: "const" as const, value: 2 },
      },
    };
    const resolveContext = { state, deps: POOL_DEPS, selfInstanceId: me1.identity.instanceId, controllerId: me };
    const label = describeCost(cost, resolveContext);
    // `intoTurn` flips into hero form, so the "else" branch (2) is the one currently live.
    expect(me1.identity.form).toBe("hero");
    expect(label).toBe("discard the top 2 cards of your deck");
  });
});

describe("impliedCostSelection / mergedCostSelection (issue #993)", () => {
  const entry = (costBranches?: readonly number[]): LegalAction =>
    ({ ...(costBranches ? { costBranches } : {}) }) as unknown as LegalAction;

  test("the one payable branch is implied; none, two or no either/or cost imply nothing", () => {
    expect(impliedCostSelection(entry([1]))).toEqual({ branch: 1 });
    expect(impliedCostSelection(entry([0, 1]))).toBeUndefined();
    expect(impliedCostSelection(entry([]))).toBeUndefined();
    expect(impliedCostSelection(entry())).toBeUndefined();
  });

  test("a counter count answered on the one payable branch keeps that branch; a picked branch wins", () => {
    expect(mergedCostSelection(entry([1]), { counters: 2 })).toEqual({ branch: 1, counters: 2 });
    expect(mergedCostSelection(entry([0, 1]), { branch: 0 })).toEqual({ branch: 0 });
    expect(mergedCostSelection(entry())).toBeUndefined();
  });
});

describe("long counter lists become a stepper", () => {
  const prompt = (n: number): Extract<CostChoicePrompt, { kind: "counters" }> => ({
    kind: "counters",
    min: 1,
    max: n,
    label: "X",
    selects: "x",
    values: Array.from({ length: n }, (_, i) => i + 1),
  });
  test("up to the button limit stays one button per number", () => {
    expect(costCountsMode(prompt(COUNT_BUTTON_LIMIT))).toBe("buttons");
    expect(costCountsMode(prompt(COUNT_BUTTON_LIMIT + 1))).toBe("stepper");
  });
  test("stepping starts at the smallest, moves one value, and clamps at both ends", () => {
    expect(stepperStart()).toBe(0);
    expect(stepperMove(0, -1, 300)).toBe(0);
    expect(stepperMove(0, 1, 300)).toBe(1);
    expect(stepperMove(299, 1, 300)).toBe(299);
  });
});

describe("stepper over sparse values", () => {
  test("+ from 2 in [1,2,5,9] lands on 5, never an unpayable 3", () => {
    const values = [1, 2, 5, 9];
    expect(values[stepperMove(1, 1, values.length)]).toBe(5);
    expect(values[stepperMove(3, 1, values.length)]).toBe(9);
  });
});

/**
 * Issue #1608: Titanium Exoskeleton (`next_evol` 40091) offered two "PAY THIS COST" buttons, one removing a confused
 * status card from the attached enemy and one a stunned one, with nothing to tell them apart. Every either/or cost in
 * the card pool is labeled here branch by branch, so a cost shape `describeCost` has no words for fails this test
 * rather than showing the player a blank choice.
 */
describe("describeCost: every either/or branch says what it costs (#1608)", () => {
  const eitherCosts = Object.entries(POOL_DEPS.abilities).flatMap(([id, definition]) =>
    definition?.cost?.either ? [{ id, branches: definition.cost.either }] : [],
  );

  test("the pool has either/or costs to check, Titanium Exoskeleton's among them", () => {
    expect(eitherCosts.map(({ id }) => id)).toContain("40091.titanium-exoskeleton-action");
  });

  test.each(["en", "es"] as const)(
    "no branch falls back to 'pay this cost', and no two branches read alike (%s)",
    (lang) => {
      for (const { id, branches } of eitherCosts) {
        const labels = inLanguage(lang, () => branches.map((branch) => describeCost(branch)));
        const fallback = inLanguage(lang, () => t("costChoice.cost.fallback"));
        expect(labels, id).not.toContain(fallback);
        expect(new Set(labels).size, `${id}: ${labels.join(" | ")}`).toBe(labels.length);
      }
    },
  );

  test("Titanium Exoskeleton's branches name the status card each removes, in English and Spanish", () => {
    const [, confused, stunned] = POOL_DEPS.abilities["40091.titanium-exoskeleton-action" as AbilityId]!.cost!.either!;
    expect(describeCost(confused!)).toBe("remove confused");
    expect(describeCost(stunned!)).toBe("remove stunned");
    expect(inLanguage("es", () => describeCost(confused!))).toBe("quita Confundido");
    expect(inLanguage("es", () => describeCost(stunned!))).toBe("quita Aturdido");
  });

  test("Haywire's three branches (zzzax 29038) say where the card comes from and what it must print", () => {
    const labels = POOL_DEPS.abilities["29038.haywire-action" as AbilityId]!.cost!.either!.map((branch) =>
      describeCost(branch),
    );
    expect(labels).toEqual([
      "discard a card from your hand with a printed energy resource",
      "discard a card with a printed energy resource",
      "take 2 indirect damage",
    ]);
  });

  // Review of #1608: a pick of characters (`["hero", "ally"]`, `["identity", "ally"]`) read "a card", and Raft
  // Breakout's combined THW condition went unsaid.
  test("a Disaster's exhaust branch (60177) names a character, and Raft Breakout's (60150) its combined THW", () => {
    const branchesOf = (id: string): readonly string[] =>
      POOL_DEPS.abilities[id as AbilityId]!.cost!.either!.map((branch) => describeCost(branch));
    expect(branchesOf("60177.mystic-incursion-action")).toContain("exhaust a character");
    expect(branchesOf("60150.imprisoned-action")).toContain(
      "exhaust any number of characters with a combined THW of more than 2",
    );
    expect(
      inLanguage("es", () =>
        POOL_DEPS.abilities["60150.imprisoned-action" as AbilityId]!.cost!.either!.map((branch) =>
          describeCost(branch),
        ),
      ),
    ).toContain("agota cualquier número de personajes con un INT combinado de más de 2");
  });
});
