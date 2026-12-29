/**
 * The recap's list against real two-hero games, each replayed from a seed by a fixed auto-player: every fact a line
 * states is checked against what the phase's own beats say happened (who defended, what was placed, which stage the
 * scheme was on). An engine rule change can move a seed's game; then pick another seed that shows the same thing.
 */
import { describe, expect, test } from "vitest";
import type { ChoiceOption, GameEvent, GameState, PlayerId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { recapListOf, recapListWordsOf, type RecapLine, type RecapList } from "./villain-recap-list.js";
import { villainRecapOf, type VillainRecap } from "./villain-recap.js";
import { engineFaults, toldTwice, untoldBeats } from "./villain-recap-untold.test-support.js";
import { appendWalkthrough, emptyWalkthrough, type Walkthrough } from "./villain-walkthrough.js";

const VIEWER = "p1" as PlayerId;
const SHE_HULK = { decks: ["core-spider-man-justice", "core-she-hulk-aggression"], stack: false };
/** Ms. Marvel with Energy Barrier in her opening hand, beside Spider-Man. */
const BARRIER = { decks: ["msm-protection", "core-spider-man-justice"], stack: true };

interface Phase {
  readonly walkthrough: Walkthrough;
  readonly recap: VillainRecap;
  readonly list: RecapList;
  /** The engine's events of the commands the phase was in. */
  readonly events: readonly GameEvent[];
}

/** Plays `seed` until the villain phase of `round` is over: end the turn or do one thing, answer choices by the seed. */
async function phaseOf(table: typeof SHE_HULK, scenarioId: string, seed: number, round: number): Promise<Phase> {
  let s = seed * 77;
  const rnd = (n: number): number => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return (s >> 8) % n;
  };
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId,
    difficulty: "standard",
    players: table.decks.map((starterDeckId) => ({ starterDeckId })),
    seed,
    ...(table.stack ? { stack: { players: { 0: ["05017"] } } } : {}),
  } as unknown as Parameters<SessionStore["start"]>[0]);

  let open: { before: GameState; walkthrough: Walkthrough; events: GameEvent[] } | null = null;
  for (let i = 0; i < 700; i++) {
    const before = store.state.game;
    const actions = store.state.legal?.actions;
    if (!before || before.outcome || !actions) break;
    if (actions.kind === "choice") {
      const { choice } = actions;
      const options = choice.options.filter((o) => !(o as ChoiceOption & { disabled?: boolean }).disabled);
      const count = Math.min(options.length, Math.max(choice.minSelections, Math.min(choice.maxSelections ?? 1, 1)));
      const pick: string[] = [];
      while (pick.length < count) pick.push(options.splice(rnd(options.length), 1)[0]!.optionId);
      await store.resolveChoice(pick as never);
      if (store.state.error) {
        await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
      }
    } else if (actions.kind === "turn") {
      const endTurn = { type: "endTurn", playerId: store.state.perspectiveId } as never;
      const moves = actions.legal.filter((e) => ["playCard", "changeForm", "basicAttack"].includes(e.action.kind));
      if (moves.length && rnd(4) > 0) {
        await store.dispatch(moves[rnd(moves.length)]!.example);
        if (store.state.error) await store.dispatch(endTurn);
      } else await store.dispatch(endTurn);
      if (store.state.error) break;
    } else break;

    const now = store.state.game!;
    const events = store.state.lastEvents;
    if (!open && events.some((e) => e.type === "stepChanged" && e.to.phase === "villain")) {
      open = { before, walkthrough: emptyWalkthrough(before.round), events: [] };
    }
    if (!open) continue;
    open.events.push(...events);
    open.walkthrough = appendWalkthrough(open.walkthrough, events, now, VIEWER, POOL_DEPS);
    if (!open.walkthrough.complete) continue;
    if (open.walkthrough.round === round) {
      const recap = villainRecapOf(open.walkthrough, open.before, now, VIEWER, POOL_DEPS);
      const list = recapListOf(recap, recapListWordsOf(now, VIEWER));
      return { walkthrough: open.walkthrough, recap, list, events: open.events };
    }
    open = null;
  }
  throw new Error(`${scenarioId} seed ${seed} never finished the villain phase of round ${round}`);
}

/**
 * Every beat of the phase is in the list, but for those another line is known to carry (`untoldBeats`), and the list
 * has a line of its own for each entry.
 */
function expectNothingLost({ walkthrough, recap, list, events }: Phase): void {
  expect(untoldBeats(walkthrough, recap, list)).toEqual([]);
  expect(toldTwice(walkthrough, list)).toEqual([]);
  expect(engineFaults(events, recap)).toEqual([]);
  const entries = recap.columns.flatMap((column) => column.entries);
  expect(list.lines.filter((line) => !line.under)).toHaveLength(entries.filter((e) => !e.tokenStayed).length);
}

const beatsOf = ({ walkthrough }: Phase): readonly string[] =>
  walkthrough.steps.flatMap((step) => step.beats.map((beat) => beat.text));
const heads = ({ list }: Phase): readonly RecapLine[] => list.lines.filter((line) => !line.under);
const headOf = (phase: Phase, text: string | RegExp): RecapLine => {
  const found = heads(phase).find((line) => (typeof text === "string" ? line.text === text : text.test(line.text)));
  expect(
    found,
    `${text} among ${heads(phase)
      .map((line) => line.text)
      .join(" | ")}`,
  ).toBeDefined();
  return found!;
};

describe("the recap's list in real two-hero games", () => {
  test("Energy Barrier's damage to the villain is not the attack's hit, and nobody is said to have blocked", async () => {
    const phase = await phaseOf(BARRIER, "rhino", 2, 1);
    expect(beatsOf(phase)).toContain("Rhino took 1 damage from Energy Barrier.");
    expect(phase.list.lines.map((line) => line.text)).toContain("Rhino took 1 damage from Energy Barrier.");
    expect(headOf(phase, "Rhino hit you").chip?.text).toBe("-1");
    expect(heads(phase).some((line) => /blocked/.test(line.text))).toBe(false);
    expectNothingLost(phase);
  }, 60_000);

  test("a hero who defends for another is named", async () => {
    const phase = await phaseOf(BARRIER, "rhino", 13, 1);
    expect(headOf(phase, /blocked Rhino$/).detail).toContain("Spider-Man defended for you");
    expect(headOf(phase, "Rhino hit you").detail).toContain("You defended for Spider-Man");
    expectNothingLost(phase);
  }, 60_000);

  test("a stunned villain's activation says it did nothing", async () => {
    const phase = await phaseOf(BARRIER, "rhino", 5, 1);
    expect(headOf(phase, "Rhino was stunned and did not attack you").chip?.text).toBe("0");
    expectNothingLost(phase);
  }, 60_000);

  test("a main scheme that advances is told, and threat is named by the stage it was placed on", async () => {
    const phase = await phaseOf(BARRIER, "ultron", 1, 1);
    const advance = phase.list.lines.findIndex((line) => line.text === "The main scheme advances to stage 2.");
    expect(advance).toBeGreaterThan(0);
    expect(phase.list.lines[advance + 1]).toMatchObject({ under: true });
    expect(phase.list.lines[advance + 1]!.text).toMatch(/entered play/);
    expect(headOf(phase, "The Crimson Cowl grew")).toBeDefined();
    const sums = heads(phase).flatMap((line) => line.detail.filter((d) => d.includes("→")));
    expect(sums[0]).toMatch(/→ The Crimson Cowl$/);
    expect(sums.at(-1)).not.toMatch(/Crimson Cowl/);
    expectNothingLost(phase);
  }, 60_000);

  test("a scheme's number is what was placed, after I Object!", async () => {
    const phase = await phaseOf(SHE_HULK, "klaw", 7, 5);
    expect(beatsOf(phase)).toContain("3 threat placed on Secret Rendezvous.");
    const klaw = heads(phase).find((line) => line.detail.some((d) => d.includes("= 4 →")))!;
    expect(klaw.chip?.text).toBe("+3");
    expectNothingLost(phase);
  }, 60_000);

  test("several cards discarded at once are all named", async () => {
    const phase = await phaseOf(BARRIER, "klaw", 1, 2);
    const line = phase.list.lines.find((each) => /cards were discarded/.test(each.text))!;
    expect(line.text).toMatch(/^9 cards .*: Solid-Sound Body, Assault, /);
    expectNothingLost(phase);
  }, 60_000);
});
