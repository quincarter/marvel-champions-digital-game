/**
 * Issue #1827, section 2.5 (suggested by @bluefireF5ran): a keyword held until a card is fully revealed (RRG 1.8
 * "Reveal", p. 38) gets one log line when something else happens first. Played on the engine's own commands against the
 * real Gang-Up (01189), with the log written after every command.
 */
import { cardId, PLAYABLE_CARDS } from "@mc/content";
import { applyCommand, type Command, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { inVillainPhase } from "../engine/session-core.js";
import { inLanguage } from "../i18n/translate.js";
import { playToHeroForm } from "../store/dev-amplify-withheld-game.js";
import { SessionStore } from "../store/session-store.js";
import { appendEvents, emptyLog, type LogState } from "./log-lines.js";
import { logWithShownBeats } from "./log-dock.js";
import { shownLine } from "./log-words.js";
import { undoLinesOf } from "./table-log.js";
import { villainRecapOf } from "./villain-recap.js";
import { tableAt } from "./villain-replay.js";
import { appendWalkthrough, emptyWalkthrough } from "./villain-walkthrough.js";

interface Harness {
  stackEncounterDeck(state: GameState, ...codes: string[]): GameState;
}
interface Staging {
  encounterCardInVillainArea(state: GameState, code: string): { state: GameState; id: InstanceId };
}
const HARNESS = import.meta.glob("../../../cards/src/testing/harness.ts");
const STAGING = import.meta.glob("../../../cards/src/testing/staging.ts");
const load = async <T>(glob: Record<string, () => Promise<unknown>>): Promise<T> =>
  (await Object.values(glob)[0]!()) as T;

const ADVANCE = "01186";
const GANG_UP = "01189";
const HYDRA_MERCENARY = "01101";
const COLOSSUS = "45031";
const HELLCAT = "56079"; // Quickstrike; "When Revealed: You are stunned…"
const WASP = "56074"; // Teamwork (Avenger); "When Revealed: Place 1 threat on the main scheme."

/** `id` printed as `code`, for a card this game's decks do not hold. */
function printedAs(state: GameState, id: InstanceId, code: string): GameState {
  const card = PLAYABLE_CARDS.find((c) => c.id === cardId(code))!;
  return {
    ...state,
    cardPool: { ...state.cardPool, [card.id]: card },
    instances: { ...state.instances, [id]: { ...state.instances[id]!, cardId: card.id } },
  };
}

interface Table {
  /** A Hydra Mercenary engaged with him, printed as this card. */
  minion?: string;
  /** The card he is dealt, Gang-Up unless said. */
  dealt?: string;
  colossus?: boolean;
  /** Two Hydra Mercenaries engaged rather than one. */
  minions?: 2;
}

async function table(options: Table = {}): Promise<GameState> {
  const { minion = options.minions ? HYDRA_MERCENARY : undefined, dealt = GANG_UP, colossus = false } = options;
  const store = new SessionStore(new LocalEngineHost());
  const players = [{ starterDeckId: "core-black-panther-protection" }];
  await store.start({ scenarioId: "rhino", difficulty: "standard", players, seed: 21 });
  await playToHeroForm(store);
  let state = store.state.game!;
  for (let n = 0; minion && n < (options.minions ?? 1); n++) {
    const placed = (await load<Staging>(STAGING)).encounterCardInVillainArea(state, HYDRA_MERCENARY);
    const seat = state.players[0]!;
    state = {
      ...placed.state,
      villainArea: placed.state.villainArea.filter((id) => id !== placed.id),
      players: [{ ...placed.state.players[0]!, playArea: [...seat.playArea, placed.id] }],
      instances: {
        ...placed.state.instances,
        [placed.id]: { ...placed.state.instances[placed.id]!, engagedWith: seat.playerId, controllerId: null },
      },
    };
    if (minion !== HYDRA_MERCENARY) state = printedAs(state, placed.id, minion);
  }
  if (colossus) {
    state = printedAs(state, state.players[0]!.hand.at(-1)!, COLOSSUS);
  }
  // Rhino's boost card for his activation, the card dealt, then his boost card for Gang-Up's attack.
  const stacked = (await load<Harness>(HARNESS)).stackEncounterDeck(state, ADVANCE, GANG_UP, ADVANCE);
  if (dealt === GANG_UP) return stacked;
  return printedAs(stacked, Object.values(stacked.encounterDecks)[0]!.deck[1]!, dealt);
}

/** Ends the turn. Colossus is played only once Gang-Up is out, paid with everything offered. */
function endTurn(start: GameState) {
  let state = start;
  let log = emptyLog();
  let walkthrough = emptyWalkthrough(start.round);
  const events: GameEvent[] = [];
  /** Where each command's events start. */
  const starts: number[] = [];
  const codeOf = (id: InstanceId): string => state.instances[id]!.cardId as string;
  const step = (next: Command): void => {
    const result = applyCommand(state, next, POOL_DEPS, { recordStates: inVillainPhase });
    if (!result.ok) throw new Error(`${next.type}: ${JSON.stringify(result)}`);
    state = result.state;
    starts.push(events.length);
    events.push(...result.events);
    const you = state.players[0]!.playerId;
    log = appendEvents(log, result.events, state, you, POOL_DEPS);
    walkthrough = appendWalkthrough(walkthrough, result.events, state, you, POOL_DEPS, result.states);
  };
  step({ type: "endTurn", playerId: state.players[0]!.playerId });
  for (let guard = 0; guard < 60 && state.pendingChoice && !state.outcome; guard++) {
    const choice = state.pendingChoice;
    const out = events.some((e) => e.type === "encounterCardRevealed" && codeOf(e.instanceId) === GANG_UP);
    const wanted = out ? choice.options.find((o) => o.optionId.includes("colossus-interrupt")) : undefined;
    const paying = choice.prompt.kind === "spendResources" || choice.prompt.kind === "chooseCards";
    step({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: wanted
        ? [wanted.optionId]
        : choice.options.slice(0, paying ? choice.maxSelections : choice.minSelections).map((o) => o.optionId),
    });
  }
  const text = (): string[] => log.lines.map(shownLine).map((line) => line.text);
  return { before: start, state, events, starts, log, walkthrough, en: text(), es: inLanguage("es", text) };
}

const waiting = (lines: readonly string[]): string[] => lines.filter((line) => /waits until|espera a que/.test(line));

/** The rail's beats, and where the waiting one is among them. */
function railOf({ walkthrough }: ReturnType<typeof endTurn>) {
  const beats = walkthrough.steps.flatMap((step) => step.beats.map((beat) => ({ ...beat, step: step.number })));
  return { beats, at: beats.findIndex((beat) => waiting([beat.text]).length > 0) };
}

describe("a keyword waiting for a reveal to finish (#1827)", () => {
  test("retaliate: said once, before the minion's attack that happens first", async () => {
    const run = endTurn(await table({ minion: HYDRA_MERCENARY }));
    expect(waiting(run.en)).toEqual(["Retaliate waits until Gang-Up is fully revealed."]);
    expect(waiting(run.es)).toEqual(["Represalia espera a que Gang-Up se revele por completo."]);
  });

  test("retaliate: said once for the whole card, however many attacks it is held against", async () => {
    const run = endTurn(await table({ minions: 2 }));
    expect(run.events.filter((e) => e.type === "keywordWaits")).toHaveLength(3);
    expect(waiting(run.en)).toEqual(["Retaliate waits until Gang-Up is fully revealed."]);
    // Its card is a link, though the reveal is many events back by now.
    const linked = () => {
      const line = run.log.lines.map(shownLine).find(({ text }) => waiting([text]).length > 0)!;
      return line.cards?.map((card) => [line.text.slice(card.start, card.end), card.cardId]);
    };
    expect(linked()).toEqual([["Gang-Up", GANG_UP]]);
    expect(inLanguage("es", linked)).toEqual([["Gang-Up", GANG_UP]]);
  });

  test("retaliate: nothing said when it resolves with nothing in between", async () => {
    const run = endTurn(await table());
    expect(waiting(run.en)).toEqual([]);
  });

  test("toughness: Colossus, played to defend during Gang-Up, is hit without his tough card", async () => {
    const run = endTurn(await table({ colossus: true }));
    const said = "Toughness waits until Gang-Up is fully revealed.";
    expect(waiting(run.en)).toEqual([said]);
    expect(run.en.indexOf(said)).toBeLessThan(run.en.findIndex((line) => line.startsWith("Colossus took")));
    expect(waiting(run.es)).toEqual(["Dureza espera a que Gang-Up se revele por completo."]);
  });

  test("a reload words the waits as the game played on did, wherever it starts over", async () => {
    for (const options of [{ minions: 2 }, { colossus: true }] as const) {
      const run = endTurn(await table(options));
      const you = run.state.players[0]!.playerId;
      const said = (log: LogState): string[] => log.lines.map(shownLine).map((line) => `${line.ref} ${line.text}`);
      const kept = new Map<number, LogState>();
      const keep = (log: LogState, point: number): void => void kept.set(point, log);
      const points = [...run.starts, ...run.events.flatMap((e, at) => (e.type === "keywordWaits" ? [at + 1] : []))];
      points.sort((a, b) => a - b);
      const whole = appendEvents(
        emptyLog(),
        run.events,
        run.state,
        you,
        POOL_DEPS,
        undefined,
        undefined,
        [],
        points,
        keep,
      );
      expect(said(whole)).toEqual(said(run.log));
      expect(kept.size).toBeGreaterThan(1);
      for (const [point, log] of kept) {
        const rest = appendEvents(log, run.events.slice(point), run.state, you, POOL_DEPS);
        expect(said(rest)).toEqual(said(run.log));
      }
    }
  });

  test("the villain phase's rail, and the log opened from it, say the wait before the damage", async () => {
    for (const [options, said, damage] of [
      [{ colossus: true }, "Toughness waits until Gang-Up is fully revealed.", "Colossus took"],
      [{ minions: 2 }, "Retaliate waits until Gang-Up is fully revealed.", "took 1 damage from Hydra Mercenary"],
    ] as const) {
      const run = endTurn(await table(options));
      const { beats } = railOf(run);
      const texts = beats.map((beat) => beat.text);
      expect(waiting(texts)).toEqual([said]);
      expect(texts.indexOf(said)).toBeLessThan(texts.map((text) => text.includes(damage)).lastIndexOf(true));
      const beat = beats[texts.indexOf(said)]!;
      expect(beat.cards?.map((card) => card.cardId)).toEqual([GANG_UP]);
      const opened = logWithShownBeats(emptyLog(), 1, beats);
      expect(waiting(opened.lines.map(shownLine).map((line) => line.text))).toEqual([said]);
    }
  });

  test("nothing floats while the rail says the wait: it floats with the beat it belongs to", async () => {
    for (const [options, float, next] of [
      [{ dealt: HELLCAT }, "STUNNED", "is stunned"],
      [{ minion: HELLCAT, dealt: WASP }, "+1 THREAT", "1 threat placed"],
    ] as const) {
      const { beats, at } = railOf(endTurn(await table(options)));
      expect(beats[at]!.floats).toBeUndefined();
      expect(beats[at + 1]!.text).toContain(next);
      expect(beats[at + 1]!.floats?.map((each) => each.text)).toContain(float);
    }
  });

  test("the table does not show what comes next while the rail says the wait", async () => {
    const run = endTurn(await table({ dealt: HELLCAT }));
    const { at } = railOf(run);
    const stunned = (revealed: number): boolean => {
      const game = tableAt(run.walkthrough, revealed)!;
      return game.instances[game.players[0]!.identity.instanceId]!.statuses.stunned > 0;
    };
    expect([stunned(at + 1), stunned(at + 2)]).toEqual([false, true]);
  });

  test("the waiting beat is no part of the attack that comes next", async () => {
    const { beats, at } = railOf(endTurn(await table({ minions: 2 })));
    expect(beats[at + 1]!.text).toBe("Hydra Mercenary attacks you.");
    expect(beats[at + 1]!.activation).not.toBeNull();
    expect(beats[at]!.activation?.id).not.toBe(beats[at + 1]!.activation!.id);
  });

  test("the recap leaves the wait out: nothing happened in it", async () => {
    for (const options of [{ minions: 2 }, { dealt: HELLCAT }, { colossus: true }] as const) {
      const { before, state, walkthrough } = endTurn(await table(options));
      const recap = villainRecapOf(walkthrough, before, state, state.players[0]!.playerId, POOL_DEPS);
      expect(JSON.stringify(recap)).not.toContain("waits until");
    }
  });

  test("a card revealed next does not count as shown while the rail says the wait", async () => {
    const run = endTurn(await table());
    const revealedAt = run.events.findIndex((event) => event.type === "encounterCardRevealed");
    const start = run.starts.filter((from) => from <= revealedAt).at(-1)!;
    const events = run.events.slice(start, run.starts[run.starts.indexOf(start) + 1]);
    const at = events.findIndex((event) => event.type === "encounterCardRevealed");
    const inner = events[at] as Extract<GameEvent, { type: "encounterCardRevealed" }>;
    // Built by hand: a wait the engine logged right before a reveal.
    const identity = run.state.players[0]!.identity.instanceId;
    const wait = { keyword: "retaliate", instanceId: identity, revealInstanceId: identity } as const;
    const told = [...events.slice(0, at), { type: "keywordWaits", ...wait } as const, ...events.slice(at)];
    const you = run.state.players[0]!.playerId;
    let walkthrough = appendWalkthrough(emptyWalkthrough(1), run.events.slice(0, start), run.state, you, POOL_DEPS);
    walkthrough = appendWalkthrough(walkthrough, told, run.state, you, POOL_DEPS);
    const rail = railOf({ ...run, walkthrough });
    expect(rail.beats[rail.at + 1]!.encounterInstanceId).toBe(inner.instanceId);
    expect(rail.beats[rail.at]!.encounterInstanceId).toBeNull();
  });

  test("Go back to here passes over the waiting line to the move it led up to", async () => {
    const run = endTurn(await table({ colossus: true }));
    const at = run.log.lines.findIndex((line) => shownLine(line).text.startsWith("Toughness waits"));
    const before = run.log.lines[at - 1]!;
    const undo = undoLinesOf(run.log.lines, [{ target: 3, lastLine: before.id }]);
    expect([...undo.keys()]).toEqual([run.log.lines[at + 1]!.id]);
  });

  test("a minion that only has to wait for its own reveal to end says nothing", async () => {
    for (const dealt of ["37026", "38030", "21067"]) {
      const run = endTurn(await table({ dealt }));
      // Something was held, so the silence is the log's and not the engine's.
      expect(run.events.some((e) => e.type === "keywordWaits")).toBe(true);
      expect(waiting(run.en)).toEqual([]);
    }
  });

  test("quickstrike: Hellcat's attack waits behind her own When Revealed", async () => {
    const run = endTurn(await table({ dealt: HELLCAT }));
    const said = "Quickstrike waits until Hellcat is fully revealed.";
    expect(waiting(run.en)).toEqual([said]);
    expect(run.en.indexOf(said)).toBeLessThan(run.en.findIndex((line) => line.endsWith("(Quickstrike).")));
    expect(waiting(run.es)).toEqual(["Ataque veloz espera a que Hellcat se revele por completo."]);
  });

  test("turned away as unique, a minion is not said to be waiting", async () => {
    const run = endTurn(await table({ minion: HELLCAT, dealt: HELLCAT }));
    expect(run.events.filter((e) => e.type === "uniqueEntryBlocked")).toHaveLength(1);
    expect(waiting(run.en)).toEqual([]);
  });

  test("teamwork: Wasp's activation waits behind her own When Revealed", async () => {
    const run = endTurn(await table({ minion: HELLCAT, dealt: WASP }));
    expect(waiting(run.en)).toEqual(["Teamwork waits until Wasp is fully revealed."]);
    expect(waiting(run.es)).toEqual(["Trabajo en equipo espera a que Wasp se revele por completo."]);
  });
});
