import { cardsInPlay, type GameState, type InstanceId, type PendingChoice } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import {
  choiceNoteOf,
  engagedNoteForms,
  inPlayCounterNote,
  optionCounterNotesOf,
  optionEngagedNamesOf,
  optionStatusesOf,
  statusInitial,
  statusLine,
  tileCounterNote,
} from "./choice-tile-notes.js";
import { POOL_DEPS } from "../content/pool.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { counterNote } from "./board-model.js";
import { playerName } from "./names.js";

const game = {
  instances: {
    a: { instanceId: "a", cardId: "27044", counters: { backup: 3 }, zone: { kind: "playArea", playerId: "p1" } },
    b: { instanceId: "b", cardId: "27044", counters: { backup: 1 }, zone: { kind: "playArea", playerId: "p1" } },
  },
} as unknown as GameState;

const option = (id: string) => ({
  optionId: id,
  label: "Field Agent",
  ref: { kind: "ability", instanceId: id as InstanceId, abilityId: "27044.field-agent-interrupt" },
});

describe("two copies of a Uses card (issue #571)", () => {
  test("a tile fits the short form of the note", () => {
    expect(tileCounterNote("1 backup counter")).toBe("1 backup");
    expect(tileCounterNote("2 backup counters")).toBe("2 backup");
    const space = [{ name: "r1c3", count: 1 }];
    expect(tileCounterNote(counterNote(space)!)).toBe("1 top-right");
    useSpanish();
    expect(tileCounterNote(counterNote(space)!)).toBe("1 superior derecha");
    expect(tileCounterNote(counterNote([{ name: "backup", count: 2 }])!)).toBe("2 refuerzos");
    useEnglish();
  });

  test("a divided or ordered prompt has no notes", () => {
    const choice = { prompt: { kind: "divide" }, options: [option("a"), option("b")] } as unknown as PendingChoice;
    expect(optionCounterNotesOf(game, choice, POOL_DEPS).size).toBe(0);
  });
});

describe("the villain phase's interrupt window words each copy's counters (issue #1262)", () => {
  const withHand = {
    villains: [],
    mainScheme: { instanceId: "m" },
    gameAreas: [],
    players: [{ playerId: "p1", seatIndex: 0, identity: { instanceId: "id" }, playArea: ["a", "b", "e"] }],
    villainArea: [],
    instances: {
      ...game.instances,
      h: { instanceId: "h", cardId: "27044", counters: { backup: 2 }, zone: { kind: "hand", playerId: "p1" } },
      e: { instanceId: "e", cardId: "27044", counters: {}, zone: { kind: "playArea", playerId: "p1" } },
    },
  } as unknown as GameState;

  test("each copy in play says what it holds, last counter included", () => {
    expect(inPlayCounterNote(withHand, "a" as InstanceId)).toBe("3 backup counters");
    expect(inPlayCounterNote(withHand, "b" as InstanceId)).toBe("1 backup counter");
  });

  test("a card with no counters, or one not in play, has no note", () => {
    expect(inPlayCounterNote(withHand, "e" as InstanceId)).toBeNull();
    expect(inPlayCounterNote(withHand, "h" as InstanceId)).toBeNull();
  });
});

describe("a tough-giving pick marks a character that is already tough (#1135 item 6)", () => {
  const toughGame = {
    villains: [],
    mainScheme: { instanceId: "m" },
    gameAreas: [],
    players: [],
    villainArea: [],
    instances: {
      a: {
        instanceId: "a",
        cardId: "x",
        counters: {},
        statuses: { tough: 1 },
        zone: { kind: "playArea", playerId: "p1" },
      },
      b: {
        instanceId: "b",
        cardId: "x",
        counters: {},
        statuses: { tough: 0 },
        zone: { kind: "playArea", playerId: "p1" },
      },
    },
  } as unknown as GameState;
  const pick = (abilityId: string, slot = "characters") =>
    ({
      prompt: { kind: "chooseTarget", slot, abilityId },
      options: ["a", "b"].map((id) => ({ optionId: id, label: id, ref: { kind: "card", instanceId: id } })),
    }) as unknown as PendingChoice;

  test("Seven Rings of Raggadorr flags only the character with a tough status", () => {
    const notes = optionCounterNotesOf(toughGame, pick("09034.seven-rings-of-raggadorr-special"), POOL_DEPS);
    expect(notes.get("a")).toBe("Already tough");
    expect(notes.has("b")).toBe(false);
  });

  test("another tough-giver (Luke Cage's Defensive Formation) is flagged too, read off its effects", () => {
    const notes = optionCounterNotesOf(toughGame, pick("62018.defensive-formation-action", "ally"), POOL_DEPS);
    expect(notes.get("a")).toBe("Already tough");
  });

  test("a pick that gives no tough status adds no note", () => {
    expect(optionCounterNotesOf(toughGame, pick("09033.images-of-ikonn-special"), POOL_DEPS).size).toBe(0);
  });
});

describe("a card choice's note (#525 item 11)", () => {
  const withPrompt = (prompt: object) => ({ prompt, options: [option("a")] }) as unknown as PendingChoice;

  test("the note a chooseCards prompt carries is shown", () => {
    const note = "A tucked card is out of play: its text stops working, and it is discarded when Spectrum leaves play.";
    expect(choiceNoteOf(withPrompt({ kind: "chooseCards", slot: "tuck", note }))).toBe(note);
  });

  test("no note, an empty note or another prompt kind has no note line", () => {
    expect(choiceNoteOf(withPrompt({ kind: "chooseCards", slot: "tuck" }))).toBeNull();
    expect(choiceNoteOf(withPrompt({ kind: "chooseCards", slot: "tuck", note: "  " }))).toBeNull();
    expect(choiceNoteOf(withPrompt({ kind: "chooseTarget", note: "x" }))).toBeNull();
  });
});

describe("who a minion option is engaged with (issue #1001)", () => {
  /** Ultron's setup deals each seat a facedown Drone: the same card back twice. */
  async function ultronGame(seats: readonly string[]): Promise<GameState> {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "ultron",
      difficulty: "standard",
      players: seats.map((starterDeckId) => ({ starterDeckId })),
      seed: 1,
    });
    for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
      const { choice } = store.state.legal.actions as {
        choice: { options: readonly { optionId: string }[]; minSelections: number };
      };
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((pick) => pick.optionId));
    }
    return store.state.game!;
  }

  const dronesOf = (state: GameState): readonly InstanceId[] =>
    cardsInPlay(state).filter((id) => state.instances[id]?.facedownAs?.kind === "minion");

  const damageChoice = (state: GameState, targets: readonly InstanceId[]): PendingChoice =>
    ({
      playerId: state.players[0]!.playerId,
      prompt: { kind: "chooseTarget" },
      options: [
        { optionId: "villain", label: "Ultron", ref: { kind: "card", instanceId: state.villains[0]!.instanceId } },
        ...targets.map((id, index) => ({
          optionId: `drone${index}`,
          label: "Drone",
          ref: { kind: "card", instanceId: id },
        })),
      ],
    }) as unknown as PendingChoice;

  test("two seats: each Drone says its seat, the villain says nothing", async () => {
    const state = await ultronGame(["core-spider-man-justice", "core-she-hulk-aggression"]);
    const drones = dronesOf(state);
    expect(drones).toHaveLength(2);
    const names = optionEngagedNamesOf(state, damageChoice(state, drones));
    expect(names.has("villain")).toBe(false);
    drones.forEach((id, index) => {
      expect(names.get(`drone${index}`)).toBe(playerName(state, state.instances[id]!.engagedWith!));
    });
    expect(new Set(names.values()).size).toBe(2);
  }, 60_000);

  test("one seat: every minion is engaged with the one hero, so no note", async () => {
    const state = await ultronGame(["core-spider-man-justice"]);
    expect(dronesOf(state).length).toBeGreaterThan(0);
    expect(optionEngagedNamesOf(state, damageChoice(state, dronesOf(state))).size).toBe(0);
  }, 60_000);

  test("worded as the board chip", () => {
    expect(engagedNoteForms("Spider-Man (Peter Parker)")).toEqual([
      "vs Spider-Man (Peter Parker)",
      "vs Spider-Man",
      "vs S.-Man",
      "vs Peter Parker",
      "vs P. Parker",
    ]);
    expect(engagedNoteForms("Captain Marvel")).toEqual(["vs Captain Marvel", "vs C. Marvel"]);
    expect(engagedNoteForms("Hulk")).toEqual(["vs Hulk"]);
    expect(engagedNoteForms("Spider-Man (Peter Parker) 2")).toEqual([
      "vs Spider-Man (Peter Parker) 2",
      "vs Spider-Man 2",
      "vs S.-M. 2",
      "vs Peter Parker 2",
      "vs P. P. 2",
      "#2 vs S.-Man",
    ]);
    expect(engagedNoteForms(undefined)).toEqual([]);
  });

  test("two seats with the same hero keep their seat number even in the shortest form (Codex, PR #1014)", () => {
    const names = ["Spider-Man (Peter Parker) 1", "Spider-Man (Peter Parker) 2"];
    const [one, two] = names.map((name) => engagedNoteForms(name, names));
    // Every form either keeps the number at its end or, last, leads with it, so a label cut from the end still has it.
    expect(one!.at(-1)).toBe("#1 vs S.-Man");
    expect(two!.at(-1)).toBe("#2 vs S.-Man");
    expect(one!.some((form) => two!.includes(form))).toBe(false);
  });

  test("a shorter form two seats would share is never offered (Codex, PR #1014)", () => {
    const names = ["Spider-Man (Peter Parker)", "Spider-Man (Miles Morales)", "Iron Man"];
    // Their hero name is shared, so a narrow tile falls back on the name in brackets, never the bare hero name (a
    // tile that only shrank and clipped the whole would drop the brackets first: Codex, PR #1014).
    expect(engagedNoteForms("Spider-Man (Peter Parker)", names)).toEqual([
      "vs Spider-Man (Peter Parker)",
      "vs Peter Parker",
      "vs P. Parker",
    ]);
    expect(engagedNoteForms("Spider-Man (Miles Morales)", names)).toEqual([
      "vs Spider-Man (Miles Morales)",
      "vs Miles Morales",
      "vs M. Morales",
    ]);
    expect(engagedNoteForms("Iron Man", names)).toEqual(["vs Iron Man"]);
    // The same seat's name twice (two minions engaged with one hero) is not another seat.
    expect(engagedNoteForms("Spider-Man (Peter Parker)", ["Spider-Man (Peter Parker)", "Iron Man"])).toEqual([
      "vs Spider-Man (Peter Parker)",
      "vs Spider-Man",
      "vs S.-Man",
      "vs Peter Parker",
      "vs P. Parker",
    ]);
  });
});

describe("an option's statuses (issue #1243)", () => {
  const statusGame = {
    villains: [],
    mainScheme: { instanceId: "m" },
    gameAreas: [],
    players: [{ playerId: "p1", seatIndex: 0, identity: { instanceId: "hero" }, playArea: [] }],
    villainArea: ["soldier", "thug", "plain"],
    instances: {
      soldier: {
        instanceId: "soldier",
        cardId: "x",
        counters: {},
        statuses: { tough: 1, stunned: 0, confused: 0 },
        zone: { kind: "playArea", playerId: "p1" },
      },
      thug: {
        instanceId: "thug",
        cardId: "x",
        counters: {},
        statuses: { tough: 0, stunned: 2, confused: 1 },
        zone: { kind: "playArea", playerId: "p1" },
      },
      plain: {
        instanceId: "plain",
        cardId: "x",
        counters: {},
        statuses: { tough: 0, stunned: 0, confused: 0 },
        zone: { kind: "playArea", playerId: "p1" },
      },
      hero: {
        instanceId: "hero",
        cardId: "x",
        counters: {},
        statuses: { tough: 0, stunned: 1, confused: 0 },
        zone: { kind: "playArea", playerId: "p1" },
      },
      hand: {
        instanceId: "hand",
        cardId: "x",
        counters: {},
        statuses: { tough: 1, stunned: 0, confused: 0 },
        zone: { kind: "hand", playerId: "p1" },
      },
    },
  } as unknown as GameState;
  const cardOption = (id: string) => ({ optionId: id, label: id, ref: { kind: "card", instanceId: id } });
  const choiceOf = (kind: string, options: readonly object[]) =>
    ({ prompt: { kind }, options }) as unknown as PendingChoice;

  test("Giant Nuisance's enemy pick: the tough minion says tough, the plain one says nothing", () => {
    const statuses = optionStatusesOf(
      statusGame,
      choiceOf("chooseTarget", ["soldier", "thug", "plain"].map(cardOption)),
    );
    expect(statuses.get("soldier")).toEqual([{ status: "tough", count: 1 }]);
    expect(statuses.get("thug")).toEqual([
      { status: "stunned", count: 2 },
      { status: "confused", count: 1 },
    ]);
    expect(statuses.has("plain")).toBe(false);
  });

  test("worded in a row as the log words them, with a stacked count", () => {
    const statuses = optionStatusesOf(statusGame, choiceOf("chooseTarget", [cardOption("thug")]));
    expect(statusLine(statuses.get("thug")!)).toBe("Stunned ×2 · Confused");
  });

  test("a player option shows its identity's statuses; a card out of play shows none", () => {
    const statuses = optionStatusesOf(
      statusGame,
      choiceOf("choosePlayer", [
        { optionId: "p", label: "p1", ref: { kind: "player", playerId: "p1" } },
        cardOption("hand"),
      ]),
    );
    expect(statuses.get("p")).toEqual([{ status: "stunned", count: 1 }]);
    expect(statuses.has("hand")).toBe(false);
  });

  test("a narrow tile's pips take the initial of the word in the player's language (Codex, PR #1244)", () => {
    const pips = [
      { status: "tough", count: 1 },
      { status: "stunned", count: 2 },
      { status: "confused", count: 1 },
      { status: "exposed", count: 1 },
    ] as const;
    expect(pips.map(statusInitial)).toEqual(["T", "S2", "C", "E1"]);
    useSpanish();
    try {
      expect(pips.map(statusInitial)).toEqual(["D", "A2", "C", "E1"]);
    } finally {
      useEnglish();
    }
  });

  test("a keyword-order tile is words, not a card, so it has none", () => {
    expect(optionStatusesOf(statusGame, choiceOf("orderKeywords", [cardOption("soldier")])).size).toBe(0);
  });
});
