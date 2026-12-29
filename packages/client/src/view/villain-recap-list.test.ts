import { beforeAll, describe, expect, test } from "vitest";
import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { playConcussiveBlastGame } from "../store/dev-concussive-blast-game.js";
import { SessionStore } from "../store/session-store.js";
import { recapListOf, recapListWordsOf, type RecapList, type RecapListWords } from "./villain-recap-list.js";
import { villainRecapOf, type RecapEntry, type VillainRecap } from "./villain-recap.js";
import { appendWalkthrough, emptyWalkthrough } from "./villain-walkthrough.js";

const ME = "p1" as PlayerId;
const id = (value: string): InstanceId => value as InstanceId;

const entry = (partial: Partial<RecapEntry>): RecapEntry => ({
  kind: "card",
  headline: "",
  detail: null,
  cardInstanceId: null,
  cardType: null,
  seat: null,
  seatIsViewer: false,
  boostInstanceIds: [],
  effects: [],
  responses: [],
  told: [],
  dealt: [],
  ...partial,
});

const attack = (
  outcome: Partial<Extract<NonNullable<RecapEntry["outcome"]>, { kind: "attack" }>>,
  partial: Partial<RecapEntry> = {},
): RecapEntry =>
  entry({
    kind: "activation",
    headline: "Rhino attacks you",
    detail: "ATK 2 + boost 1 = 3",
    cardInstanceId: id("rhino"),
    seat: "YOU",
    seatIsViewer: true,
    outcome: {
      kind: "attack",
      enemyName: "Rhino",
      attackedPlayerId: ME,
      targetId: id("spidey"),
      targetPlayerId: ME,
      defender: null,
      taken: null,
      defeatedId: null,
      ...outcome,
    },
    ...partial,
  });

const ally = {
  defender: { instanceId: id("cat"), ally: true, playerId: null },
  targetId: id("cat"),
  targetPlayerId: null,
};
const selfDefense = { defender: { instanceId: id("spidey"), ally: false, playerId: ME } };

const words = (playerCount = 1): RecapListWords => ({
  viewer: ME,
  playerCount,
  villainCount: 1,
  seatName: (playerId) => (playerId === ME ? "Spider-Man" : "Black Widow"),
  cardName: (instanceId) => (instanceId === "cat" ? "Black Cat" : String(instanceId)),
  typeWord: (type) => type,
});

const recapOf = (entries: readonly RecapEntry[], step = 2): VillainRecap => ({
  round: 3,
  villain: { name: "Rhino", hp: 13, max: 14 },
  changes: [],
  columns: [{ number: step, title: "", entries }],
});

const firstOf = (one: RecapEntry, step = 2, count = 1) => recapListOf(recapOf([one], step), words(count)).lines[0]!;

describe("recapListOf", () => {
  test("says an attack by how it came out, with the damage in a signed chip and the sum under it", () => {
    expect(firstOf(attack({ taken: 4 }))).toMatchObject({
      text: "Rhino hit you",
      chip: { text: "-4", tone: "damage" },
      detail: ["ATK 2 + boost 1 = 3"],
    });
    expect(firstOf(attack({ ...ally, taken: 1 })).text).toBe("Black Cat blocked Rhino");
    expect(firstOf(attack({ ...ally, taken: 3, defeatedId: id("cat") })).text).toBe("Rhino defeated Black Cat");
    expect(firstOf(attack(selfDefense))).toMatchObject({
      text: "You blocked Rhino",
      chip: { text: "0", tone: "quiet" },
    });
    expect(firstOf(attack({})).text).toBe("Rhino attacked you");
  });

  test("an activation that never resolved keeps the grid's words and has no number", () => {
    expect(firstOf(entry({ kind: "activation", headline: "Rhino attacks you" }))).toMatchObject({
      text: "Rhino attacks you",
      chip: null,
    });
  });

  test("a scheme and the threat step carry a threat chip, and a reveal says who revealed what", () => {
    const grew = entry({ outcome: { kind: "threat", schemeName: "The Break-In!", threat: 1 } });
    expect(firstOf(grew, 1)).toMatchObject({ text: "The Break-In! grew", chip: { text: "+1", tone: "threat" } });
    const schemed = entry({ outcome: { kind: "scheme", enemyName: "Rhino", playerId: "p1" as PlayerId, threat: 2 } });
    expect(firstOf(schemed)).toMatchObject({ text: "Rhino schemed", chip: { text: "+2", tone: "threat" } });
    const revealed = entry({ headline: "Charge", cardType: "attachment", seat: "YOU", seatIsViewer: true });
    expect(firstOf(revealed, 4)).toMatchObject({ text: "You revealed Charge", detail: ["attachment"] });
    expect(firstOf({ ...revealed, seat: "Black Widow", seatIsViewer: false }, 4).text).toBe(
      "Black Widow revealed Charge",
    );
  });

  test("every effect and answer is a line of its own, in order, with what it changed", () => {
    const one = attack(
      { taken: 4 },
      {
        told: [
          {
            text: "Rhino recovered 4 damage.",
            response: null,
            change: { kind: "heal", targetInstanceId: id("rhino"), amount: 4 },
            subject: id("rhino"),
          },
          {
            text: "you discarded Web-Shooter.",
            response: { seat: "YOU", isViewer: true, playerId: ME, text: "you discarded Web-Shooter." },
            change: null,
            subject: id("web"),
          },
        ],
      },
    );
    const lines = recapListOf(recapOf([one]), words()).lines;
    expect(lines.map((line) => [line.text, line.chip?.text ?? null, line.under])).toEqual([
      ["Rhino hit you", "-4", false],
      ["Rhino recovered 4 damage.", "+4", true],
      ["You discarded Web-Shooter.", null, true],
    ]);
    expect(lines[2]!.picture).toEqual({ kind: "card", instanceId: "web" });
  });

  test("who defended is one line where the attack's own line says it, and kept where it does not", () => {
    const told = [
      { text: "Black Cat defends.", response: null, says: "defender" as const, change: null, subject: id("cat") },
    ];
    const count = (entry: RecapEntry) => recapListOf(recapOf([entry]), words()).lines.length;
    expect(count(attack({ ...ally, taken: 1 }, { told }))).toBe(1);
    expect(count(attack(selfDefense, { told }))).toBe(1);
    // A defender the line does not name is still told.
    expect(count(attack({ taken: 1 }, { told }))).toBe(2);
  });

  test("an ally merely attacked or hit was not a blocker", () => {
    const hit = firstOf(attack({ targetId: id("cat"), targetPlayerId: null, taken: 2 }));
    expect(hit.text).toBe("Rhino hit Black Cat");
    expect(hit.detail).toContain("Black Cat took 2");
  });

  test("a hero who defends for another is named, and the hit is theirs", () => {
    const sheHulk = "p2" as PlayerId;
    const defender = { instanceId: id("hulk"), ally: false, playerId: sheHulk };
    const line = firstOf(attack({ targetId: id("hulk"), targetPlayerId: sheHulk, defender, taken: 4 }), 2, 2);
    expect(line.text).toBe("Rhino hit Black Widow");
    expect(line.detail).toContain("Black Widow defended for you");
    const blocked = firstOf(attack({ targetId: id("hulk"), targetPlayerId: sheHulk, defender }), 2, 2);
    expect(blocked.text).toBe("Black Widow blocked Rhino");
  });

  test("a stunned or confused enemy did nothing", () => {
    const outcome = { kind: "cancelled", enemyName: "Rhino", playerId: ME, activation: "attack" } as const;
    const stunned = entry({ kind: "activation", outcome: { ...outcome, status: "stunned" } });
    expect(firstOf(stunned)).toMatchObject({ text: "Rhino was stunned and did not attack you", chip: { text: "0" } });
    const confused = entry({ kind: "activation", outcome: { ...outcome, activation: "scheme", status: "confused" } });
    expect(firstOf(confused).text).toBe("Rhino was confused and did not scheme");
  });

  test("an attack a revealed card started says which card", () => {
    expect(firstOf(attack({ taken: 1 }, { fromCard: "Assault" }), 4).detail[0]).toBe("From Assault");
  });

  test("a one-hero game is dealt to you, and a token that stays says nothing", () => {
    const dealt = [{ instanceId: id("a"), playerId: ME, seat: "YOU", isViewer: true }];
    const each = entry({ headline: "1 card each, facedown", dealt, dealtNow: true });
    const textAt = (playerCount: number) => recapListOf(recapOf([each]), words(playerCount)).lines[0]!.text;
    expect(textAt(1)).toBe("You were dealt 1 card, facedown");
    expect(textAt(2)).toBe("1 card each, facedown");
    const stayed = entry({ headline: "Token passes: you → you", tokenStayed: true });
    expect(recapListOf(recapOf([stayed]), words()).lines).toEqual([]);
  });

  test("with several villains the title is the round's, not one villain's turn", () => {
    const recap = recapOf([attack({ taken: 1 })]);
    expect(recapListOf(recap, words()).title).toBe("Rhino's turn");
    expect(recapListOf(recap, { ...words(), villainCount: 2 }).title).toBe("Round 3 recap");
  });

  test("names whose line it is only with more than one hero", () => {
    expect(firstOf(attack({ taken: 1 })).seat).toBeNull();
    expect(firstOf(attack({ taken: 1 }), 2, 2).seat).toEqual({ name: "Against you", isViewer: true });
    const p2 = "p2" as PlayerId;
    const theirs = attack(
      { taken: 2, attackedPlayerId: p2, targetId: id("widow"), targetPlayerId: p2 },
      { seat: "Black Widow", seatIsViewer: false },
    );
    expect(firstOf(theirs, 2, 2)).toMatchObject({
      text: "Rhino hit Black Widow",
      seat: { name: "Against Black Widow" },
    });
  });

  test("the figures are each hero, the threat and the villain; the grid's other tiles are the facts", () => {
    const change = { note: null, text: null, highlight: false, playerId: null } as const;
    const list = recapListOf(
      {
        ...recapOf([]),
        changes: [
          { ...change, kind: "threat", label: "THE BREAK-IN!", from: 4, to: 5, max: 7 },
          { ...change, kind: "threat", label: "BREAKOUT", from: 0, to: 2, max: null },
          { ...change, kind: "hp", label: "SPIDER-MAN · YOU", from: 7, to: 3, max: 10, playerId: ME },
          { ...change, kind: "allyHp", label: "BLACK CAT", from: null, to: null, max: null, text: "LEFT PLAY" },
          { ...change, kind: "encounterDeck", label: "ENCOUNTER DECK", from: 24, to: 21, max: null },
          { ...change, kind: "firstPlayer", label: "FIRST PLAYER", from: null, to: null, max: null, text: "NOW YOU" },
        ],
      },
      words(),
    );
    expect(list.title).toBe("Rhino's turn");
    expect(list.figures.map((f) => [f.label, f.value, f.max, f.note])).toEqual([
      ["You", 3, 10, "was 7"],
      ["Threat", 5, 7, "was 4"],
      ["Rhino", 13, 14, null],
    ]);
    expect(list.facts).toEqual(["BREAKOUT 0 → 2", "BLACK CAT LEFT PLAY", "ENCOUNTER DECK 24 → 21"]);
  });
});

/** Every line of the grid is a line of the list, unless the entry's own line says it (who defended, who was defeated). */
function expectNothingLost(recap: VillainRecap, list: RecapList): void {
  const texts = list.lines.map((line) => line.text.toLowerCase());
  const entries = recap.columns.flatMap((column) => column.entries);
  for (const each of entries) {
    const merged = each.told.filter((told) => told.says).map((told) => told.text);
    for (const text of [...each.effects, ...each.responses.map((response) => response.text)]) {
      if (!merged.includes(text)) expect(texts).toContain(text.toLowerCase());
    }
  }
  const lineable = entries.filter((each) => !each.tokenStayed);
  expect(list.lines.filter((line) => !line.under)).toHaveLength(lineable.length);
}

describe("the list and the grid tell the same villain phase (#1712's game)", () => {
  let recap: VillainRecap;
  let list: RecapList;

  beforeAll(async () => {
    const store = new SessionStore(new LocalEngineHost());
    await playConcussiveBlastGame(store);
    let game: GameState = store.state.game!;
    const before = game;
    const viewer = game.players[0]!.playerId;
    let walkthrough = emptyWalkthrough(1);
    // Ends the turn and takes the first legal answer to everything after.
    await store.dispatch({ type: "endTurn", playerId: viewer });
    for (let i = 0; i < 40; i++) {
      game = store.state.game!;
      walkthrough = appendWalkthrough(walkthrough, store.state.lastEvents, game, viewer, POOL_DEPS);
      const choice = game.pendingChoice;
      if (walkthrough.complete || !choice) break;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
    }
    recap = villainRecapOf(walkthrough, before, game, viewer, POOL_DEPS);
    list = recapListOf(recap, recapListWordsOf(game, viewer));
  }, 60_000);

  test("every effect and answer of the grid is a line of the list", () => {
    expectNothingLost(recap, list);
  });

  test("Rhino's attack is said by its result, with the sum under it", () => {
    const line = list.lines.find((each) => each.key === "2:0")!;
    expect(line.text).toMatch(/Rhino/);
    expect(line.chip).not.toBeNull();
    expect(line.detail[0]).toMatch(/^ATK \d/);
  });
});
