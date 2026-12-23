/**
 * Issue #1655 sections 2, 4.1, 4.2 and 4.3 (reported by @bluefireF5ran), each played on the engine's own commands with
 * the log written after every command, as the game writes it: a name read from the state after the command was the wrong
 * one, a card changing place had no line, and a prevented or unpaid cost read as a contradiction. The cards no game here
 * can play are in `log-lines-1655.test.ts`.
 */
import { cardId } from "@mc/content";
import { applyCommand, type Command, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { emptyRecord, recordEvents } from "../engine/game-record.js";
import { summarizeGame } from "../engine/game-summary.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { inLanguage } from "../i18n/translate.js";
import { playToHeroForm } from "../store/dev-amplify-withheld-game.js";
import { ARMOR_PLATING, UNIVERSAL_WEAPON, recardFromDeck } from "../store/dev-weapon-cost-game.js";
import { SessionStore } from "../store/session-store.js";
import { appendCardHistory, cardHistoryOf, emptyCardHistoryLog } from "./card-history.js";
import { PAST_GAME_NAMES } from "./game-label-names.js";
import { gameOverModel } from "./game-over-model.js";
import { fullLogLines } from "./log-export.js";
import { appendEvents, emptyLog } from "./log-lines.js";
import { shownLine } from "./log-words.js";

const BUILD_SUPPORT = "40027";
const ROOT_STOMP = "16005";

async function heroGame(scenarioId: string): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId,
    difficulty: "standard",
    players: [{ starterDeckId: "groot-protection" }],
    seed: 2026,
  });
  await playToHeroForm(store);
  return store.state.game!;
}

/** The options to pick for the open choice, or null for its fewest. */
type Pick = (state: GameState) => readonly string[] | null;
const accepting =
  (part: string): Pick =>
  (state) => {
    const hit = state.pendingChoice!.options.find((option) => option.optionId.includes(part));
    return hit ? [hit.optionId] : null;
  };

/** Plays `command` and answers every choice after it, appending to the log command by command. */
function played(start: GameState, command: Command, pick: Pick = () => null) {
  let state = start;
  let log = emptyLog();
  const events: GameEvent[] = [];
  const step = (next: Command) => {
    const result = applyCommand(state, next, POOL_DEPS);
    if (!result.ok) throw new Error(`${next.type}: ${JSON.stringify(result)}`);
    state = result.state;
    events.push(...result.events);
    log = appendEvents(log, result.events, state, state.players[0]!.playerId, POOL_DEPS);
  };
  step(command);
  for (let guard = 0; guard < 80 && state.pendingChoice && !state.outcome; guard++) {
    const choice = state.pendingChoice;
    const picks = pick(state) ?? choice.options.slice(0, choice.minSelections).map((option) => option.optionId);
    step({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: picks as (typeof choice.options)[number]["optionId"][],
    });
  }
  const text = () => log.lines.map(shownLine).map((line) => line.text);
  return { state, events, en: text(), es: inLanguage("es", text) };
}

const patch = (state: GameState, id: InstanceId, change: object): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...state.instances[id]!, ...change } },
});
const seatOne = (state: GameState) => state.players[0]!;
const heroOf = (state: GameState): InstanceId => seatOne(state).identity.instanceId;
const find = (state: GameState, code: string): InstanceId => {
  const hit = Object.values(state.instances).find((instance) => instance.cardId === cardId(code));
  if (!hit) throw new Error(`no ${code} in the game`);
  return hit.instanceId;
};
const nameOf = (state: GameState, id: InstanceId): string => state.cardPool[state.instances[id]!.cardId]!.name;
const endTurn = (state: GameState): Command => ({ type: "endTurn", playerId: seatOne(state).playerId });
/** One threat left on `scheme`, and the hero ready to take it off. */
const thwartLast = (state: GameState, scheme: InstanceId, pick?: Pick) =>
  played(
    patch(patch(state, scheme, { threat: 1 }), heroOf(state), { exhausted: false }),
    {
      type: "basicThwart",
      playerId: seatOne(state).playerId,
      thwarterInstanceId: heroOf(state),
      schemeInstanceId: scheme,
    },
    pick,
  );

/** `code` out of the encounter deck and engaged with the player. */
function engaged(state: GameState, code: string): GameState {
  const id = find(state, code);
  const without = (pile: readonly InstanceId[]) => pile.filter((other) => other !== id);
  return patch(
    {
      ...state,
      encounterDecks: Object.fromEntries(
        Object.entries(state.encounterDecks).map(([deckId, pile]) => [
          deckId,
          { ...pile, deck: without(pile.deck), discard: without(pile.discard) },
        ]),
      ),
      players: state.players.map((player, index) =>
        index === 0 ? { ...player, playArea: [...player.playArea, id] } : player,
      ),
    },
    id,
    { faceup: true, engagedWith: seatOne(state).playerId, controllerId: null },
  );
}

describe("Nebula", () => {
  let game: GameState;
  beforeAll(async () => {
    game = await heroGame("nebula");
  }, 60_000);

  test("the threat that completes a main scheme is on the stage it completed (The Art of Evasion)", () => {
    const run = played(patch(game, game.mainScheme.instanceId, { threat: 40 }), endTurn(game));
    const done = run.en.indexOf("The main scheme is complete.");
    expect(run.en[done - 1]).toBe("1 threat placed on The Art of Evasion.");
    // From the advance on, the threat is on the new stage.
    expect(run.en.slice(done).filter((line) => line.includes("The Art of Evasion"))).toEqual([]);
    expect(run.en.slice(done).some((line) => line.endsWith("threat placed on Warp Drive Initiated."))).toBe(true);
  });

  test("the Power Stone changing hands by its own ability is told", () => {
    const { state, id } = recardFromDeck(game, ROOT_STOMP, "hand");
    const payment = seatOne(state)
      .hand.filter((card) => card !== id)
      .slice(0, 2)
      .map((fromHand) => ({ fromHand }));
    const run = played(state, {
      type: "playCard",
      playerId: seatOne(state).playerId,
      cardInstanceId: id,
      payment,
      attachToInstanceId: null,
    });
    expect(run.state.instances[find(run.state, "16149")]!.attachedTo).toBe(heroOf(run.state));
    expect(run.en.filter((line) => line.startsWith("Power Stone"))).toEqual([
      "Power Stone moves from Nebula to Groot.",
    ]);
    expect(run.es.filter((line) => line.endsWith(" pasa de Nebula a Groot."))).toHaveLength(1);
  });

  test.each([
    ["Pirate Commander", "16138", "hand", "from your hand", "desde tu mano"],
    ["Pirate Lackey", "16139", "deck", "from your deck", "desde tu mazo"],
  ])("%s names the card it removes from the game", (_name, code, from, en, es) => {
    const run = played(engaged(game, code), endTurn(game));
    const removed = run.events.find(
      (event) => event.type === "cardMoved" && event.to.kind === "removedFromGame" && event.from.kind === from,
    );
    if (removed?.type !== "cardMoved") throw new Error("nothing was removed from the game");
    const name = nameOf(run.state, removed.instanceId);
    expect(run.en.filter((line) => line.includes("removed from the game"))).toEqual([
      `${name} is removed from the game ${en}.`,
    ]);
    expect(run.es.filter((line) => line.includes("se retira de la partida"))).toEqual([expect.stringContaining(es)]);
    // Another seat's view, and the exported log, say whose card it was.
    const exported = () => fullLogLines(run.events, run.state, POOL_DEPS).map((line) => line.text);
    expect(exported()).toContain(`${name} is removed from the game from Groot's ${from}.`);
    expect(inLanguage("es", exported)).toContainEqual(expect.stringMatching(/ de Groot\.$/));
  });
});

describe("Ronan the Accuser: Universal Weapon", () => {
  let game: GameState;
  beforeAll(async () => {
    game = await heroGame("ronan-the-accuser");
  }, 60_000);
  const useWeapon = (state: GameState, pick?: Pick) =>
    played(
      state,
      {
        type: "useAbility",
        playerId: seatOne(state).playerId,
        cardInstanceId: find(state, UNIVERSAL_WEAPON),
        abilityId: "16109.universal-weapon-action" as Extract<Command, { type: "useAbility" }>["abilityId"],
        payment: [],
      },
      pick,
    );

  test("is named though its own ability shuffled it into the encounter deck", () => {
    const run = useWeapon(game);
    expect(run.state.instances[find(run.state, UNIVERSAL_WEAPON)]!.attachedTo).toBeNull();
    expect(run.en).toContain("Groot took 2 damage from Universal Weapon.");
    expect(run.en).toContain("Universal Weapon — take 2 damage.");
    // The encounter card its cost dealt is still facedown, and stays unnamed.
    expect(run.en.filter((line) => line.includes("facedown"))).toEqual(["You are dealt a facedown encounter card."]);
    expect(run.en.some((line) => line.includes("cost was not paid"))).toBe(false);
  });

  test("Inspect's history of a card tells the same: the weapon by name, and its unpaid cost", () => {
    const historyOf = (run: ReturnType<typeof useWeapon>, id: InstanceId) =>
      cardHistoryOf(appendCardHistory(emptyCardHistoryLog(), run.events), id, run.state, null, POOL_DEPS)
        .map((line) => line.text)
        .join(" ");
    const paid = useWeapon(game);
    expect(historyOf(paid, heroOf(game))).toContain("Groot took 2 damage from Universal Weapon.");
    const unpaid = useWeapon(
      recardFromDeck(game, ARMOR_PLATING, "playArea").state,
      accepting("16162.armor-plating-interrupt"),
    );
    expect(historyOf(unpaid, find(unpaid.state, UNIVERSAL_WEAPON))).toContain("Universal Weapon's cost was not paid");
  });

  test("an exported log, which words the whole game at once, names it too, though it was in the deck before", () => {
    const run = useWeapon(game);
    const weapon = find(game, UNIVERSAL_WEAPON);
    const move = { type: "cardMoved", instanceId: weapon, cardId: cardId(UNIVERSAL_WEAPON) } as const;
    const deck = { kind: "encounterDeck", deckId: Object.keys(game.encounterDecks)[0]! } as const;
    const attached = { kind: "attachment", hostInstanceId: game.villains[0]!.instanceId } as const;
    const earlier = [
      { ...move, from: { kind: "encounterDiscard", deckId: deck.deckId }, to: deck },
      { ...move, from: deck, to: attached },
    ] as unknown as GameEvent[];
    const exported = fullLogLines([...earlier, ...run.events], run.state, POOL_DEPS).map((line) => line.text);
    expect(exported).toContain("Groot took 2 damage from Universal Weapon.");
    expect(exported).toContain("Universal Weapon — take 2 damage.");
  });

  test("says its cost was not paid when Armor Plating prevents the damage", () => {
    const run = useWeapon(
      recardFromDeck(game, ARMOR_PLATING, "playArea").state,
      accepting("16162.armor-plating-interrupt"),
    );
    expect(run.state.instances[find(run.state, UNIVERSAL_WEAPON)]!.attachedTo).not.toBeNull();
    expect(run.en.slice(-2)).toEqual([
      "Armor Plating prevents 2 damage to Groot.",
      "Universal Weapon's cost was not paid: 0 of its 2 damage was taken, so what it pays for does not happen. What was paid stays paid.",
    ]);
    expect(run.en.some((line) => line.includes("took 0 damage"))).toBe(false);
    expect(run.es.at(-2)).toContain("evita 2 de daño a Groot.");
    expect(run.es.at(-1)).toContain("no se pagó: se recibió 0 de sus 2 de daño");
  });
});

describe("Escape the Museum", () => {
  test("each stage's last threat is on that stage, and the win names the scheme rather than the villain", async () => {
    const game = await heroGame("escape-the-museum");
    const scheme = game.mainScheme.instanceId;
    const second = thwartLast(game, scheme);
    expect(second.en).toContain("1 threat removed from The Missing Milano.");
    const third = thwartLast(second.state, scheme);
    expect(third.en).toContain("1 threat removed from Lost in the Museum.");
    const won = thwartLast(third.state, scheme);
    expect(won.state.outcome).toEqual({ result: "win", reason: "villainDefeated" });
    expect(won.en).toEqual(["1 threat removed from The Great Escape.", "The Great Escape ended the game. You win."]);
    expect(won.es.at(-1)).toMatch(/ terminó la partida\. Victoria\.$/);

    // Past games keeps which card won with the game, by the stage that did, and the final blow stats read it too.
    const record = recordEvents(emptyRecord(), won.events, won.state, POOL_DEPS);
    const summary = summarizeGame(won.state, record, POOL_DEPS)!;
    expect(summary.wonBy).toEqual({ cardId: "16082a", stageIndex: 2 });
    expect(PAST_GAME_NAMES.wonByName!(summary.wonBy!)).toBe("The Great Escape");
    const over = gameOverModel(won.state, record, null, POOL_DEPS, "en");
    expect(over.headline).toBe("The players win");
    expect(over.finalBlow).toMatchObject({
      title: "The Great Escape ended the game",
      body: "If there is no threat here, the players win the game.",
      cardInstanceId: scheme,
    });

    // A reload during the villain phase words the game in two parts, each reading what came after it.
    const all = [...second.events, ...third.events, ...won.events];
    const texts = (log: ReturnType<typeof emptyLog>) => log.lines.map(shownLine).map((line) => line.text);
    const me = seatOne(game).playerId;
    const before = second.events.findIndex((event) => event.type === "mainSchemeAdvanced");
    const [head, tail] = [all.slice(0, before), all.slice(before)];
    const split = appendEvents(emptyLog(), head, won.state, me, POOL_DEPS, undefined, undefined, tail);
    expect(texts(split)).toContain("1 threat removed from The Missing Milano.");
    expect(texts(appendEvents(split, tail, won.state, me, POOL_DEPS))).toEqual(
      texts(appendEvents(emptyLog(), all, won.state, me, POOL_DEPS)),
    );
  }, 60_000);
});

describe("Risky Business", () => {
  test("the last infamy counters come off the side of Criminal Enterprise that was up, not the one it turns to", async () => {
    const game = await heroGame("risky-business");
    const enterprise = find(game, "02006a");
    const run = played(
      patch(patch(game, enterprise, { counters: { infamy: 1 } }), heroOf(game), { exhausted: false }),
      {
        type: "basicAttack",
        playerId: seatOne(game).playerId,
        attackerInstanceId: heroOf(game),
        targetInstanceId: game.villains[0]!.instanceId,
      },
    );
    expect(run.state.instances[enterprise]!.flipped).toBe(true);
    const counters = (texts: readonly string[]) => texts.filter((text) => text.includes("infamy"));
    expect(counters(run.en)).toEqual([expect.stringContaining("Criminal Enterprise")]);
    const exported = fullLogLines(run.events, run.state, POOL_DEPS).map((line) => line.text);
    expect(counters(exported)).toEqual([expect.stringContaining("Criminal Enterprise")]);
  }, 60_000);
});

describe("Build Support", () => {
  test("names the support it puts into play from the deck", async () => {
    const { state, id } = recardFromDeck(await heroGame("rhino"), BUILD_SUPPORT, "villainArea");
    const support = seatOne(state).deck.find(
      (card) => state.cardPool[state.instances[card]!.cardId]!.type === "support",
    )!;
    const run = thwartLast(state, id, accepting(support));
    expect(seatOne(run.state).playArea).toContain(support);
    expect(run.en.at(-1)).toBe(`You put ${nameOf(state, support)} into play from your deck.`);
    expect(run.es.at(-1)).toMatch(/^Pusiste en juego .+ desde tu mazo\.$/);
  }, 60_000);
});
