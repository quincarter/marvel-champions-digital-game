/** The new tables' log (#659): the log's lines as rows, with an attack told once and added up. */
import type { GameEvent, GameState, InstanceId, PlayerId } from "@mc/engine";
import { beforeAll, describe, expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import type { LogFacts, LogRole, LogTerm } from "./log-facts.js";
import { appendEvents, emptyLog, plainLogLine, withSeedLine, type LogEntry, type LogState } from "./log-lines.js";
import { logWithShownBeats } from "./log-dock.js";
import { shownLine } from "./log-words.js";
import { draftsOf, tableLogOf, undoLinesOf, type LogRow } from "./table-log.js";

/** Damage and threat, by the kind of amount a row shows them as. */
interface Dealt {
  damage: number;
  threatUp: number;
}

/** A game played by a fixed hand for three rounds: the log after each command, and what the engine dealt in all. */
async function played(
  scenarioId: string,
  starterDeckIds: readonly string[],
): Promise<{ readonly logs: readonly LogState[]; readonly dealt: Dealt }> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId,
    difficulty: "standard",
    players: starterDeckIds.map((starterDeckId) => ({ starterDeckId })),
    seed: 2026,
  });
  const me = store.state.game!.players[0]!;
  const logs: LogState[] = [];
  const dealt: Dealt = { damage: 0, threatUp: 0 };
  const record = (): void => {
    for (const event of store.state.lastEvents) {
      if (event.type === "damageDealt") dealt.damage += event.amount;
      if (event.type === "threatPlaced") dealt.threatUp += event.amount;
    }
    logs.push(
      appendEvents(logs.at(-1) ?? emptyLog(), store.state.lastEvents, store.state.game!, me.playerId, POOL_DEPS),
    );
  };
  record();
  let turn = 0;
  for (let step = 0; step < 90 && store.state.game!.round < 4; step++) {
    const legal = store.state.legal!;
    if (legal.actions.kind === "choice") {
      const { choice } = legal.actions;
      const hero = choice.options.find((option) => option.optionId === me.identity.instanceId);
      const defends = choice.prompt.kind === "declareDefender" && hero && step % 2 === 1;
      await store.resolveChoice(
        defends ? [hero.optionId] : choice.options.slice(0, choice.minSelections).map((option) => option.optionId),
      );
    } else if (legal.actions.kind === "turn") {
      const isHero = store.state.game!.players[0]!.identity.form === "hero";
      const wanted = ["changeForm", "basicThwart", "basicAttack", "playCard"];
      const entries = legal.actions.legal;
      const move = entries.find(
        (entry) => wanted.includes(entry.action.kind) && !(entry.action.kind === "changeForm" && isHero),
      );
      const end = entries.find((entry) => entry.action.kind === "endTurn")!;
      await store.dispatch((turn++ % 4 === 3 ? end : (move ?? end)).example);
    } else break;
    record();
  }
  return { logs, dealt };
}

const rhinoGame = async () => (await played("rhino", ["core-spider-man-justice"])).logs;

/** Every row in the order it was played: the log itself shows the newest first. */
const rowsOf = (log: Pick<LogState, "lines">): readonly LogRow[] =>
  tableLogOf(log)
    .flatMap((group) => group.rows)
    .reverse();
const sumText = (row: LogRow | undefined): readonly string[] =>
  row?.sum ? [...row.sum.rows, row.sum.total].map((line) => `${line.label} ${line.value}`) : [];

it("names the hero of every turn when one person plays them all", async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-black-panther-protection" }, { starterDeckId: "core-she-hulk-aggression" }],
    seed: 2026,
  });
  let log = emptyLog();
  for (let step = 0; step < 60 && store.state.game!.round < 3; step++) {
    // The board reads the log as the seat that acts.
    const { lastEvents, game, perspectiveId, legal } = store.state;
    log = appendEvents(log, lastEvents, game!, perspectiveId, POOL_DEPS);
    if (legal!.actions.kind === "choice") {
      const { choice } = legal!.actions;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
    } else if (legal!.actions.kind === "turn") {
      const of = (kind: string) =>
        legal!.actions.kind === "turn" && legal!.actions.legal.find((e) => e.action.kind === kind);
      const flip = game!.players.find((p) => p.playerId === perspectiveId)!.identity.form === "alterEgo";
      await store.dispatch(((flip && of("changeForm")) || of("endTurn") || undefined)!.example);
    }
  }
  const headings = tableLogOf(log).map((group) => group.heading);
  expect(headings).toEqual(
    expect.arrayContaining(["Round 1: Black Panther (T'Challa)'s turn", "Round 1: She-Hulk's turn"]),
  );
  const texts = rowsOf(log).map((row) => row.text);
  expect(texts).toContain("Black Panther (T'Challa) is dealt a facedown encounter card");
  expect(texts).toContain("She-Hulk is dealt a facedown encounter card");
  expect([...headings, ...texts].filter((text) => /\byour?\b/i.test(text))).toEqual([]);
});

it("shows each point of damage and threat once, and only sums that add up", async () => {
  const { logs, dealt } = await played("klaw", ["core-black-panther-protection", "core-she-hulk-aggression"]);
  const rows = rowsOf(logs.at(-1)!);
  const shown = (kind: keyof Dealt): number =>
    rows.reduce((sum, { amount }) => sum + (amount?.kind === kind ? Number(amount.text.slice(1)) : 0), 0);
  expect({ damage: shown("damage"), threatUp: shown("threatUp") }).toEqual(dealt);
  const sums = rows.flatMap((row) => row.sum ?? []);
  expect(sums.length).toBeGreaterThan(5);
  for (const { rows: terms, total } of sums) {
    // A defense larger than the attack leaves 0.
    expect(
      Math.max(
        0,
        terms.reduce((sum, term) => sum + Number(term.value), 0),
      ),
    ).toBe(Number(total.value));
  }
});

describe("a real game against Rhino", () => {
  let logs: readonly LogState[];
  beforeAll(async () => {
    logs = await rhinoGame();
  });
  const log = (): LogState => logs.at(-1)!;

  it("groups the rows under each part of the round, the newest part and its newest row on top", () => {
    const groups = tableLogOf(log());
    expect(groups.slice(-4).map((group) => group.heading)).toEqual([
      "Round 2: villain phase",
      "Round 2: your turn",
      "Round 1: villain phase",
      "Round 1: your turn",
    ]);
    expect(groups.at(-4)!.rows.at(-1)!.text).toMatch(/^The Break-In! grew to/);
  });

  it("tells an attack once, with its boost card named and the sum ending in the damage taken", () => {
    const hit = rowsOf(log()).find((row) => row.text.startsWith("Rhino hit you"));
    expect(hit).toMatchObject({ text: "Rhino hit you. You did not defend", lead: 14, picture: { cardId: "01094" } });
    expect(hit?.amount).toMatchObject({ kind: "damage", text: "-3", label: "3 damage" });
    expect(sumText(hit)).toEqual(["Rhino attack 2", "Boost: False Alarm +1", "Damage to you 3"]);
    expect(rowsOf(log()).some((row) => /^Boost: False Alarm|took 3 damage from Rhino/.test(row.text))).toBe(false);
  });

  it("takes your defense off, and shows no amount for an attack that dealt none", () => {
    const blocked = rowsOf(log()).find((row) => row.text === "Sandman attacked you. You defended");
    expect(blocked?.amount).toBeNull();
    expect(sumText(blocked)).toEqual(["Sandman attack 3", "Your defense -3", "Damage to you 0"]);
  });

  it("adds up a scheme a treachery started, whose boost card has no attack line before it", () => {
    const schemed = rowsOf(log()).find((row) => row.text.startsWith("Rhino schemed"));
    expect(schemed?.text).toBe("Rhino schemed. The Break-In! grew to 5 of 7");
    expect(schemed?.amount).toMatchObject({ kind: "threatUp", text: "+3" });
    expect(sumText(schemed)).toEqual(["Rhino scheme 1", "Boost: Shadow of the Past +2", "Threat on The Break-In! 3"]);
  });

  it("says a scheme's threat as it was after that line, not as it is now", () => {
    const grew = rowsOf(log()).filter((row) => row.text.startsWith("The Break-In! grew to"));
    expect(grew.slice(0, 3).map((row) => row.text)).toEqual([
      "The Break-In! grew to 1 of 7",
      "The Break-In! grew to 2 of 7",
      "The Break-In! grew to 6 of 7",
    ]);
  });

  it("loses no line: each is a row, a heading, or told by the row that takes it in", () => {
    const drafts = draftsOf(log().lines);
    const told = drafts.flatMap((draft) => [...draft.above, ...draft.entries]).map((line) => line.id);
    expect(new Set(told).size).toBe(told.length);
    const lost = log().lines.filter((line) => !told.includes(line.id) && line.facts?.role?.is !== "heading");
    expect(lost).toEqual([]);
  });

  it("pictures only the back of a facedown card", () => {
    const facedown = rowsOf(log()).find((row) => row.text.includes("facedown encounter card"));
    expect(facedown).toMatchObject({ cards: [], picture: { back: "encounter" } });
  });

  it("gives the undo button to the row that began the move, and none to a point off the record", () => {
    const at = logs.findIndex((each) => each.lines.length >= 3 && each.lines.length < log().lines.length);
    const lastLine = logs[at]!.lines.at(-1)!.id;
    const undo = undoLinesOf(log().lines, [
      { target: 7, lastLine },
      { target: 5, lastLine: null },
      { target: 9, lastLine: log().lines.at(-1)!.id },
    ]);
    expect([...undo.values()]).toEqual([7]);
    const rows = tableLogOf(log(), undo).flatMap((group) => group.rows);
    expect(rows.filter((row) => row.undo !== null)).toHaveLength(1);
  });

  it("tells a villain phase still being shown with its own lines, and nothing past what the table has shown", () => {
    const start = log().lines.findIndex((line) => shownLine(line).text === "Rhino attacks you.");
    const held = { ...log(), lines: log().lines.slice(0, start) };
    const beats = log()
      .lines.slice(start, start + 2)
      .map((line) => ({ step: 2, text: shownLine(line).text }));
    const shown = rowsOf(logWithShownBeats(held, 1, beats, log()));
    expect(shown.slice(-2).map((row) => [row.text, row.picture])).toEqual([
      ["Rhino attacks you", expect.objectContaining({ cardId: "01094" })],
      ["You did not defend", expect.objectContaining({ cardId: "01001a" })],
    ]);
  });
});

describe("a line read from the events around it", () => {
  let state: GameState;
  let me: PlayerId;
  beforeAll(async () => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 3,
    });
    state = store.state.game!;
    me = state.players[0]!.playerId;
  }, 60_000);
  const after = (log: LogState, ...events: readonly object[]): LogState =>
    appendEvents(log, events as readonly GameEvent[], state, me, POOL_DEPS);

  it("puts the seed under the setup, with what the setup did", () => {
    const seat = state.players[0]!;
    const log = after(withSeedLine(emptyLog(), 3), {
      type: "damageHealed",
      targetInstanceId: seat.identity.instanceId,
      amount: 1,
    });
    expect(tableLogOf(log).map((group) => [group.heading, group.rows.length])).toEqual([["Setup", 2]]);
  });

  it("still says you thwarted when a choice in the middle put the threat in the next command", () => {
    const hero = state.players[0]!.identity.instanceId;
    const scheme = state.mainScheme.instanceId;
    const thwart = (phase: string) => ({
      type: "triggerEvent",
      phase,
      event: { kind: "thwart", thwarterInstanceId: hero, schemeInstanceId: scheme, playerId: me, basic: true },
    });
    const removed = { type: "threatRemoved", schemeInstanceId: scheme, sourceInstanceId: hero, amount: 1 };
    const log = after(after(after(emptyLog(), thwart("initiated")), removed), thwart("resolved"), removed);
    expect(rowsOf(log).map((row) => row.text)).toEqual([
      "You thwarted The Break-In!",
      "You took threat off The Break-In!",
    ]);
  });

  it("keeps the picture of a card it names that went back into a deck, and none for one nobody saw", () => {
    const [deckId, pile] = Object.entries(state.encounterDecks)[0]!;
    const [shown, unseen] = pile.deck as [InstanceId, InstanceId];
    const revealed = {
      type: "encounterCardRevealed",
      playerId: me,
      instanceId: shown,
      cardId: state.instances[shown]!.cardId,
    };
    const back = {
      type: "cardMoved",
      instanceId: shown,
      cardId: revealed.cardId,
      from: { kind: "encounterDiscard", deckId },
      to: { kind: "encounterDeck", deckId },
    };
    const [row] = rowsOf(after(emptyLog(), revealed, back));
    expect(row?.picture).toEqual({ cardId: revealed.cardId });
    const healed = { type: "damageHealed", targetInstanceId: unseen, amount: 1 };
    const [hidden] = rowsOf(after(emptyLog(), healed));
    expect(hidden).toMatchObject({ picture: null });
  });

  it("says whom an attack was made on when its damage goes to another character", () => {
    const [villain, scheme] = [state.villains[0]!.instanceId, state.mainScheme.instanceId];
    const [row] = rowsOf(
      after(emptyLog(), {
        type: "attackResolved",
        enemyInstanceId: villain,
        targetInstanceId: state.players[0]!.identity.instanceId,
        damageTo: scheme,
        baseAtk: 2,
        boostIcons: 0,
        defenseReduction: 0,
        damageDealt: 2,
      }),
    );
    expect(row?.text).toBe("Rhino hit The Break-In! instead of you");
  });

  it("lists an attack that took threat off a scheme under Threat, not Damage", () => {
    const [villain, scheme] = [state.villains[0]!.instanceId, state.mainScheme.instanceId];
    const attack = {
      type: "attackResolved",
      enemyInstanceId: villain,
      targetInstanceId: state.players[0]!.identity.instanceId,
      removesThreatFrom: scheme,
      baseAtk: 2,
      boostIcons: 0,
      defenseReduction: 0,
      damageDealt: 2,
    };
    expect(rowsOf(after(emptyLog(), attack))[0]?.kinds).toEqual(["threat"]);
  });

  it("keeps the picture of a status line the villain phase has shown", () => {
    const held = withSeedLine(emptyLog(), 3);
    const live = after(held, {
      type: "statusGiven",
      instanceId: state.villains[0]!.instanceId,
      status: "tough",
    });
    const beat = { step: 2, text: plainLogLine(shownLine(live.lines.at(-1)!)).text };
    const [row] = rowsOf(logWithShownBeats(held, 1, [beat], live)).slice(-1);
    expect(row).toMatchObject({ picture: { cardId: "01094" }, tags: [{ status: "tough" }] });
  });

  it("says when threat was the only option left, and for which card", () => {
    const [villain, scheme] = [state.villains[0]!.instanceId, state.mainScheme.instanceId];
    const placed = {
      type: "threatPlaced",
      schemeInstanceId: scheme,
      sourceInstanceId: null,
      amount: 2,
      total: 5,
      target: 7,
    };
    const only = { type: "optionChosen", onlyOption: true };
    const chosen = { type: "targetChosen", instanceIds: [villain] };
    expect(rowsOf(after(emptyLog(), chosen, only, placed)).at(-1)?.text).toBe(
      "The Break-In! grew to 5 of 7. It was the only option left for Rhino",
    );
    expect(rowsOf(after(emptyLog(), placed)).at(-1)?.text).toBe("The Break-In! grew to 5 of 7");
  });

  it("lists a card discarded from a hand under Cards", () => {
    const seat = state.players[0]!;
    const card = seat.hand[0]!;
    const cardId = state.instances[card]!.cardId;
    const log = after(emptyLog(), { type: "cardDiscardedFromHand", playerId: me, instanceId: card, cardId });
    expect(rowsOf(log)[0]?.kinds).toContain("cards");
  });
});

describe("adding an attack up", () => {
  let next = 0;
  const line = (words: string, role?: LogRole, more: Partial<LogFacts> = {}): LogEntry => ({
    id: `l${next++}`,
    ref: "",
    round: 3,
    words,
    links: [],
    tags: [],
    voice: "villain",
    facts: { heading: "Round 3: villain phase", kinds: [], ...(role ? { role } : {}), ...more },
  });
  const term = (words: string, n: number): LogTerm => ({ words, n });
  const attack = (over: Partial<Extract<LogRole, { is: "attack" }>> = {}): LogEntry =>
    line(
      "Rhino hit you for 4.",
      {
        is: "attack",
        missed: "Rhino attacked you",
        defeats: "Rhino defeated you",
        atk: [term("Rhino attack", 2), term("Charge", 3)],
        boost: 2,
        defense: term("Your defense", -3),
        damage: 4,
        total: "Damage to you",
        ...over,
      },
      { of: "a", lead: "Rhino hit you", amount: { kind: "damage", n: 4 } },
    );
  const starts = (): LogEntry => line("Rhino attacks you.", { is: "activation" }, { of: "a" });
  const boost = (name: string, n: number): LogEntry =>
    line(`Boost: ${name}.`, { is: "boost", term: term(`Boost: ${name}`, n) }, { of: "a" });
  const hurt = (n: number): LogEntry =>
    line(`You took ${n} damage.`, { is: "hurt", n }, { of: "a", lead: "Rhino hit you" });
  const rows = (...lines: LogEntry[]): readonly LogRow[] => rowsOf({ lines });

  it("reads as the drawing does: attack, Charge, boost, defense, damage", () => {
    const [row, ...rest] = rows(starts(), boost("Shocker", 2), attack(), hurt(4));
    expect(rest).toEqual([]);
    expect(sumText(row)).toEqual([
      "Rhino attack 2",
      "Charge +3",
      "Boost: Shocker +2",
      "Your defense -3",
      "Damage to you 4",
    ]);
  });

  it("counts icons no boost card shows, a cancelled one included", () => {
    expect(sumText(rows(starts(), boost("Shocker", 2), attack({ boost: 1, damage: 3 }), hurt(3))[0])).toContain(
      "Other boost icons -1",
    );
  });

  it("names what prevented damage, keeps that line, and ends on what was taken", () => {
    const tough = line("Tough prevented 4.", { is: "prevented", term: term("Tough", -4) }, { of: "a" });
    const all = rows(starts(), attack({ boost: 2 }), tough);
    expect(all.map((row) => row.text)).toEqual(["Rhino attacked you", "Tough prevented 4"]);
    expect(sumText(all[0]).slice(-2)).toEqual(["Tough -4", "Damage to you 0"]);
    expect(all[0]!.amount).toBeNull();
  });

  it("always adds up: a difference nothing explains is a row of its own", () => {
    expect(sumText(rows(starts(), attack({ boost: 0, damage: 2 }), hurt(5))[0])).toEqual([
      "Rhino attack 2",
      "Charge +3",
      "Your defense -3",
      "Other effects +3",
      "Damage to you 5",
    ]);
  });

  it("never lets a defense bigger than the attack count below nothing", () => {
    const small = attack({ atk: [term("Rhino attack", 1)], boost: 0, damage: 0 });
    expect(sumText(rows(starts(), small)[0])).toEqual(["Rhino attack 1", "Your defense -3", "Damage to you 0"]);
  });

  it("says who was defeated in the row of the hit that did it", () => {
    const all = rows(starts(), attack(), hurt(4), line("You are defeated.", { is: "defeated" }, { of: "a" }));
    expect(all.map((row) => row.text)).toEqual(["Rhino defeated you"]);
  });

  it("leaves damage from anything else a row of its own", () => {
    const other = line("You took 1 damage.", { is: "hurt", n: 1 });
    expect(rows(starts(), attack(), hurt(4), other)).toHaveLength(2);
  });

  it("says what of a divided attack went to others, and shows no amount when all of it did", () => {
    const [all] = rows(attack({ boost: 0, defense: null, damage: 5, came: { landed: 0, elsewhere: 5, prevented: 0 } }));
    expect(all).toMatchObject({ text: "Rhino attacked you", amount: null });
    expect(sumText(all)).toEqual(["Rhino attack 2", "Charge +3", "Dealt to others -5", "Damage to you 0"]);
  });

  it("ends a scheme on the threat really placed", () => {
    const scheme = line(
      "Rhino schemes.",
      {
        is: "scheme",
        sch: [term("Rhino scheme", 1)],
        boost: 2,
        placed: 3,
        came: { landed: 1, elsewhere: 0, prevented: 1 },
        total: "Threat on The Break-In!",
      },
      { of: "a", lead: "Rhino schemed", amount: { kind: "threatUp", n: 3 } },
    );
    const [row] = rows(boost("Shocker", 2), scheme);
    expect(row!.amount?.text).toBe("+1");
    expect(sumText(row)).toEqual([
      "Rhino scheme 1",
      "Boost: Shocker +2",
      "Prevented -1",
      "Other effects -1",
      "Threat on The Break-In! 1",
    ]);
  });

  it("goes back to a row's own move, not the End turn its heading tells", () => {
    const turn = line("Jessica Jones takes a turn.", { is: "heading" });
    const move = line("Jessica Jones thwarted.", undefined);
    const undone = (...points: [LogEntry, number][]) =>
      tableLogOf({ lines: [turn, move] }, new Map(points.map(([entry, at]) => [entry.id, at])))[0]!.rows[0]!.undo;
    expect(undone([turn, 49], [move, 50])).toBe(50);
    expect(undone([turn, 49])).toBe(49);
  });
});
