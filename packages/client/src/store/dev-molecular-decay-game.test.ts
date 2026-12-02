import {
  activeEncounterDeck,
  activeEncounterDeckId,
  applyCommand,
  boostIconsFor,
  cardOf,
  type Command,
  type GameState,
  type InstanceId,
  type PendingChoice,
  type TriggerEvent,
} from "@mc/engine";
import { afterEach, describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { boostCountCardsOf, triggerWindowContextOf } from "../view/trigger-window-context.js";
import { countedBoostOf } from "../view/villain-walkthrough.js";
import { nextTurn } from "./dev-game-steps.js";
import { atBoostCountWindow, playToMolecularDecayWindow, toMolecularDecayTurn } from "./dev-molecular-decay-game.js";
import { SessionStore } from "./session-store.js";

const ADVANCE = "01186"; // 0 boost icons
const CAUGHT_OFF_GUARD = "01188"; // 1 boost icon
const SHADOW_OF_THE_PAST = "01190"; // 2 boost icons
const CHAOS_CONTROL = "15001a.chaos-control";
const CREST = "15009.scarlet-witchs-crest-interrupt";

const abilityOption = (choice: PendingChoice, abilityId: string) =>
  choice.options.find((option) => option.ref.kind === "ability" && option.ref.abilityId === abilityId);

const instanceOf = (game: GameState, code: string) =>
  Object.keys(game.instances).find((id) => game.instances[id]!.cardId === code)! as InstanceId;

const contextOf = (game: GameState) =>
  triggerWindowContextOf(game, game.pendingChoice!, game.players[0]!.playerId, POOL_DEPS)!;

/** The card the open window's count is of (the deck holds other copies of the same card). */
const countedNow = (game: GameState): InstanceId => {
  const prompt = game.pendingChoice!.prompt;
  if (prompt.kind !== "chooseTriggers" || prompt.event.kind !== "boostIconsCounting") throw new Error("no count");
  return prompt.event.cardInstanceId;
};

/** The card a count's live event frame counts instead (`replaceBoostCount`). */
const countFromNow = (game: GameState): InstanceId => {
  for (const frame of game.stack) {
    if (frame.kind === "event" && frame.stage === "apply" && frame.event.kind === "boostIconsCounting") {
      if (frame.event.countFrom) return frame.event.countFrom;
    }
  }
  throw new Error("no replacement");
};

const villainDamage = (game: GameState) => game.instances[game.villains[0]!.instanceId]!.damage;

const plural = (count: number) => `${count} boost icon${count === 1 ? "" : "s"}`;

// Played on the engine directly, from the turn Molecular Decay is played on, so a test can change that state first.
function apply(state: GameState, command: Command): GameState {
  const result = applyCommand(state, command, POOL_DEPS);
  if (!result.ok) throw new Error(`${command.type} rejected: ${result.error.message}`);
  return result.state;
}

function answer(state: GameState, selected: readonly string[]): GameState {
  const choice = state.pendingChoice!;
  return apply(state, {
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.choiceId,
    selectedOptionIds: selected,
  });
}

/** Answers each choice with its first legal picks (the enemy, the payment) until a boost count's window opens. */
function toWindow(state: GameState): GameState {
  let game = state;
  for (let guard = 0; guard < 30 && game.pendingChoice && !atBoostCountWindow(game); guard++) {
    const { options, minSelections } = game.pendingChoice;
    game = answer(
      game,
      options.slice(0, Math.max(1, minSelections)).map((option) => option.optionId),
    );
  }
  expect(atBoostCountWindow(game)).toBe(true);
  return game;
}

/** Uses `abilityId` in the open window, answering its "Increase by 1" / "Decrease by 1" with `label`. */
function use(state: GameState, abilityId: string, label?: string): GameState {
  let game = answer(state, [abilityOption(state.pendingChoice!, abilityId)!.optionId]);
  for (let guard = 0; guard < 5 && game.pendingChoice && !atBoostCountWindow(game); guard++) {
    const choice = game.pendingChoice;
    const picked = choice.options.find((option) => option.label === label);
    game = answer(
      game,
      picked ? [picked.optionId] : choice.options.slice(0, choice.minSelections).map((o) => o.optionId),
    );
  }
  return game;
}

/** Declines every window left until Molecular Decay's attack is done. */
function finish(state: GameState): GameState {
  let game = state;
  for (let guard = 0; guard < 30 && game.pendingChoice; guard++) game = answer(game, []);
  expect(game.pendingChoice).toBeNull();
  return game;
}

/** The encounter deck holding exactly `codes`, top first, every other encounter card in its discard pile. */
function deckOfExactly(state: GameState, ...codes: readonly string[]): GameState {
  const piles = activeEncounterDeck(state);
  const top = codes.map((code) => instanceOf(state, code));
  const rest = [...piles.deck, ...piles.discard].filter((id) => !top.includes(id));
  return {
    ...state,
    encounterDecks: { ...state.encounterDecks, [activeEncounterDeckId(state)]: { deck: top, discard: rest } },
  };
}

/** The encounter deck holding exactly `ids`, top first, every other encounter card in its discard pile. */
function deckOfExactlyIds(state: GameState, ...ids: readonly InstanceId[]): GameState {
  const piles = activeEncounterDeck(state);
  const rest = [...piles.deck, ...piles.discard].filter((id) => !ids.includes(id));
  return {
    ...state,
    encounterDecks: { ...state.encounterDecks, [activeEncounterDeckId(state)]: { deck: [...ids], discard: rest } },
  };
}

/** A card's printed name, as the test expects a card everyone has seen to be named. */
const publicCardName = (game: GameState, id: InstanceId) => cardOf(game, id)!.name;

/** `card` moved facedown into the encounter deck, on top or at the bottom. */
function intoDeck(state: GameState, card: InstanceId, where: "top" | "bottom"): GameState {
  const piles = activeEncounterDeck(state);
  const deck = piles.deck.filter((id) => id !== card);
  return {
    ...state,
    instances: { ...state.instances, [card]: { ...state.instances[card]!, faceup: false } },
    encounterDecks: {
      ...state.encounterDecks,
      [activeEncounterDeckId(state)]: {
        deck: where === "top" ? [card, ...deck] : [...deck, card],
        discard: piles.discard.filter((id) => id !== card),
      },
    },
  };
}

async function molecularDecayTurn(): Promise<{ readonly start: GameState; readonly decay: Command }> {
  const store = new SessionStore(new LocalEngineHost());
  const decay = await toMolecularDecayTurn(store);
  expect(decay).not.toBeNull();
  return { start: store.state.game!, decay: decay! };
}

afterEach(useEnglish);

// Issue #1098: Chaos Control and Scarlet Witch's Crest are offered one card at a time, so the sheet lists every card
// Molecular Decay discarded, with the icons each will count, before the player decides.
describe("the Molecular Decay dev game", () => {
  test("names the cards Molecular Decay discarded, follows Chaos Control's replacement, and marks counted cards", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await playToMolecularDecayWindow(store);
    const context = () => contextOf(store.state.game!);
    expect(atBoostCountWindow(store.state.game)).toBe(true);
    expect(context().headline).toBe("Counting the boost icons on Advance");
    expect(context().whyNow).toBe(
      "Molecular Decay counts the boost icons on Advance (0 boost icons) and Caught Off Guard (1 boost icon)",
    );
    // Shadow of the Past is still facedown on the encounter deck: a count of it names nothing.
    const game = store.state.game!;
    const shadow = instanceOf(game, SHADOW_OF_THE_PAST);
    const prompt = game.pendingChoice!.prompt;
    const event = prompt.kind === "chooseTriggers" ? prompt.event : null;
    expect(boostCountCardsOf(game, { ...event, cardInstanceId: shadow } as TriggerEvent, POOL_DEPS)).toBeNull();

    // In Spanish: the app's words (the card names come from the card data, English until it carries Spanish names).
    useSpanish();
    expect(context().headline).toBe("Se cuentan los iconos de Aumento de Advance");
    expect(context().whyNow).toBe(
      "Molecular Decay cuenta los iconos de Aumento de Advance (0 iconos de Aumento) y Caught Off Guard (1 icono de Aumento)",
    );
    useEnglish();

    // Chaos Control discards Shadow of the Past and counts it instead; the Crest is offered again for that count.
    const chaos = abilityOption(store.state.game!.pendingChoice!, CHAOS_CONTROL);
    expect(chaos).toBeDefined();
    await store.resolveChoice([chaos!.optionId]);
    expect(atBoostCountWindow(store.state.game)).toBe(true);
    expect(context().headline).toBe("Counting the boost icons on Shadow of the Past instead of Advance");
    expect(context().whyNow).toBe(
      "Molecular Decay counts the boost icons on Advance → Shadow of the Past (2 boost icons) and Caught Off Guard (1 boost icon)",
    );

    // Declined: Advance is counted (2, Shadow of the Past's), and the Crest is offered for Caught Off Guard.
    await store.resolveChoice([]);
    expect(atBoostCountWindow(store.state.game)).toBe(true);
    expect(context().headline).toBe("Counting the boost icons on Caught Off Guard");
    expect(context().whyNow).toBe(
      "Molecular Decay counts the boost icons on Advance (counted) and Caught Off Guard (1 boost icon). Counted so far: 2 boost icons",
    );

    // Declined: 5 + 2 + 1, as the sheet said.
    await store.resolveChoice([]);
    expect(villainDamage(store.state.game!)).toBe(8);
  }, 60_000);

  test.each([
    ["Increase by 1", 1, 7],
    // Floored at 0: Advance has none to take away.
    ["Decrease by 1", 0, 6],
  ])(
    "the Crest's %s shows in the count, the running total and the damage dealt",
    async (label, advance, damage) => {
      const { start, decay } = await molecularDecayTurn();
      let game = use(toWindow(apply(start, decay)), CREST, label);
      expect(atBoostCountWindow(game)).toBe(true);
      expect(contextOf(game).whyNow).toBe(
        `Molecular Decay counts the boost icons on Advance (${plural(advance)}) and Caught Off Guard (1 boost icon)`,
      );
      game = answer(game, []);
      expect(contextOf(game).whyNow).toBe(
        `Molecular Decay counts the boost icons on Advance (counted) and Caught Off Guard (1 boost icon). Counted so far: ${plural(advance)}`,
      );
      expect(villainDamage(finish(game))).toBe(damage);
    },
    60_000,
  );

  test("still lists the discarded cards when discarding them empties the encounter deck and it reshuffles", async () => {
    const { start, decay } = await molecularDecayTurn();
    const game = toWindow(apply(deckOfExactly(start, ADVANCE, CAUGHT_OFF_GUARD), decay));
    // Both are back in the reshuffled deck, facedown, but were seen as they were discarded.
    const deck = activeEncounterDeck(game).deck;
    expect(deck).toContain(instanceOf(game, ADVANCE));
    expect(deck).toContain(instanceOf(game, CAUGHT_OFF_GUARD));
    expect(contextOf(game).headline).toBe("Counting the boost icons on Advance");
    expect(contextOf(game).whyNow).toBe(
      "Molecular Decay counts the boost icons on Advance (0 boost icons) and Caught Off Guard (1 boost icon)",
    );
    expect(villainDamage(finish(game))).toBe(6);
  }, 60_000);

  test("names Chaos Control's card when discarding it empties the encounter deck and it reshuffles", async () => {
    const { start, decay } = await molecularDecayTurn();
    const opened = toWindow(apply(deckOfExactly(start, ADVANCE, CAUGHT_OFF_GUARD, SHADOW_OF_THE_PAST), decay));
    const game = use(opened, CHAOS_CONTROL);
    expect(activeEncounterDeck(game).deck).toContain(countFromNow(game));
    expect(contextOf(game).headline).toBe("Counting the boost icons on Shadow of the Past instead of Advance");
    expect(contextOf(game).whyNow).toBe(
      "Molecular Decay counts the boost icons on Advance → Shadow of the Past (2 boost icons) and Caught Off Guard (1 boost icon)",
    );
    expect(villainDamage(finish(game))).toBe(8);
  }, 60_000);

  test("a card never seen keeps its icons and the total hidden, while its public replacement is shown", async () => {
    const { start, decay } = await molecularDecayTurn();
    const opened = toWindow(apply(start, decay));
    const advance = countedNow(opened);
    // As if Advance had been counted where it lay, facedown in the deck (Astral Projection's kind of count).
    const moved = intoDeck(opened, advance, "bottom");
    const hidden: GameState = {
      ...moved,
      stack: moved.stack.map((frame) => {
        if (frame.kind !== "event" || frame.event.kind !== "boostIconsCounting" || !frame.event.seen) return frame;
        return { ...frame, event: { ...frame.event, seen: frame.event.seen.filter((id) => id !== advance) } };
      }),
    };
    expect(contextOf(hidden).headline).not.toContain("Advance");
    expect(contextOf(hidden).whyNow).toBe("Molecular Decay counts the boost icons on Caught Off Guard (1 boost icon)");
    // Chaos Control's Shadow of the Past was discarded faceup: its icons are public, under the hidden card's name.
    const replaced = use(hidden, CHAOS_CONTROL);
    expect(contextOf(replaced).headline).toMatch(/^Counting the boost icons on Shadow of the Past instead of /);
    expect(contextOf(replaced).headline).not.toContain("Advance");
    expect(contextOf(replaced).whyNow).toMatch(
      /^Molecular Decay counts the boost icons on .+ → Shadow of the Past \(2 boost icons\) and Caught Off Guard \(1 boost icon\)$/,
    );
    expect(contextOf(replaced).whyNow).not.toContain("Advance");
    // Counted: no running total, which would give Advance's count away.
    expect(contextOf(answer(replaced, [])).whyNow).toBe(
      "Molecular Decay counts the boost icons on Caught Off Guard (1 boost icon)",
    );
  }, 60_000);

  test("a replacement never seen keeps its icons hidden", async () => {
    const { start, decay } = await molecularDecayTurn();
    const replaced = use(toWindow(apply(start, decay)), CHAOS_CONTROL);
    // As if the replacing card had been counted facedown on the deck: no `countFromSeen`, and on top of the deck.
    const unseen = intoDeck(
      {
        ...replaced,
        stack: replaced.stack.map((frame) => {
          if (frame.kind !== "event" || frame.event.kind !== "boostIconsCounting") return frame;
          const { countFromSeen: _seen, ...event } = frame.event;
          return { ...frame, event };
        }),
      },
      countFromNow(replaced),
      "top",
    );
    expect(contextOf(unseen).headline).toBe("Counting the boost icons on a facedown card instead of Advance");
    expect(contextOf(unseen).whyNow).toBe("Molecular Decay counts the boost icons on Caught Off Guard (1 boost icon)");
    // Once that count is done, the running total would include the unseen card's icons: it is left out.
    const next = answer(unseen, []);
    expect(atBoostCountWindow(next)).toBe(true);
    expect(contextOf(next).whyNow).toBe(
      "Molecular Decay counts the boost icons on Advance (counted) and Caught Off Guard (1 boost icon)",
    );
  }, 60_000);

  test("a count of the same card for another effect is not taken for this one's", async () => {
    const { start, decay } = await molecularDecayTurn();
    const opened = toWindow(apply(start, decay));
    const advance = countedNow(opened);
    const second = answer(opened, []);
    const open = second.stack.find((frame) => frame.kind === "event" && frame.stage === "apply")!;
    // A count of Advance still waiting beneath, reporting to another effect's slot.
    const other = {
      ...open,
      frameId: `${open.frameId}-other`,
      stage: "interrupts",
      event: { kind: "boostIconsCounting", enemyInstanceId: null, cardInstanceId: advance, playerId: null },
      reportTo: { frameId: `${open.frameId}-elsewhere`, prefix: "elsewhere" },
    } as unknown as GameState["stack"][number];
    const nested: GameState = { ...second, stack: [...second.stack, other] };
    expect(contextOf(nested).whyNow).toBe(
      "Molecular Decay counts the boost icons on Advance (counted) and Caught Off Guard (1 boost icon). Counted so far: 0 boost icons",
    );
  }, 60_000);

  test("an activation's boost count names Chaos Control's card in the Crest's window and the walkthrough", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await playToMolecularDecayWindow(store);
    await store.resolveChoice([]);
    await store.resolveChoice([]);
    const turn = await nextTurn(store);
    const end = turn?.legal.find((entry) => entry.action.kind === "endTurn");
    expect(end).toBeDefined();
    await store.dispatch(end!.example);
    // Through the villain phase, declining everything, to Rhino's attack's boost count.
    const countedCard = (game: GameState | null): InstanceId | null => {
      const prompt = game?.pendingChoice?.prompt;
      return prompt?.kind === "chooseTriggers" &&
        prompt.event.kind === "boostIconsCounting" &&
        prompt.event.enemyInstanceId !== null
        ? prompt.event.cardInstanceId
        : null;
    };
    for (let guard = 0; guard < 40 && !countedCard(store.state.game); guard++) {
      const choice = store.state.game?.pendingChoice;
      if (!choice) break;
      const decline = choice.prompt.kind === "declareDefender" ? ["decline"] : [];
      const picks = choice.options.slice(0, choice.minSelections).map((option) => option.optionId);
      await store.resolveChoice(choice.minSelections > 0 ? picks : decline);
    }
    const boost = countedCard(store.state.game);
    expect(boost).not.toBeNull();
    expect(store.state.game!.instances[boost!]!.cardId).toBe(SHADOW_OF_THE_PAST);
    expect(contextOf(store.state.game!).headline).toBe("Counting the boost icons on Shadow of the Past");

    const boostStep = (game: GameState) => {
      const activation = game.stack.find((frame) => frame.kind === "enemyAttack" || frame.kind === "enemyScheme");
      return activation?.kind === "enemyAttack" || activation?.kind === "enemyScheme" ? activation.boost : undefined;
    };
    const atCount = store.state.game!;
    const game = use(atCount, CHAOS_CONTROL);
    // The Crest's window for the same count: the card Chaos Control discarded is the one counted now.
    expect(countedCard(game)).toBe(boost);
    const from = boostStep(game)?.countFrom;
    expect(from).toBeDefined();
    expect(from).not.toBe(boost);
    const fromName = game.instances[from!] ? publicCardName(game, from!) : "";
    expect(contextOf(game).headline).toBe(`Counting the boost icons on ${fromName} instead of Shadow of the Past`);
    // The "Being counted" strip shows and inspects the card counted, with its icons; the rail keeps the boost card.
    const icons = (id: InstanceId) => boostIconsFor(game, POOL_DEPS, id, game.players[0]!.playerId);
    expect(countedBoostOf(game.pendingChoice!, game, null, POOL_DEPS)).toEqual({
      instanceId: boost,
      source: from,
      name: `${fromName} instead of Shadow of the Past`,
      icons: icons(from!),
      reason: "counting",
    });

    // Chaos Control's discard empties the deck, which resets: its card is facedown in the deck, yet was seen.
    const onlyCard = activeEncounterDeck(atCount).deck[0]!;
    const short = deckOfExactlyIds(atCount, onlyCard);
    const reset = use(short, CHAOS_CONTROL);
    expect(boostStep(reset)).toMatchObject({ countFrom: onlyCard, countFromSeen: true });
    expect(activeEncounterDeck(reset).deck).toContain(onlyCard);
    const name = publicCardName(reset, onlyCard);
    expect(contextOf(reset).headline).toBe(`Counting the boost icons on ${name} instead of Shadow of the Past`);
    // Facedown in the deck now: named and counted, but no strip to draw or inspect.
    expect(countedBoostOf(reset.pendingChoice!, reset, null, POOL_DEPS)).toEqual({
      instanceId: boost,
      source: null,
      name: `${name} instead of Shadow of the Past`,
      icons: boostIconsFor(reset, POOL_DEPS, onlyCard, reset.players[0]!.playerId),
      reason: "counting",
    });
  }, 90_000);
});
