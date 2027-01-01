/**
 * The keyword-order choice, staged from a real pending choice: a two-round Rhino game from the pool's own cards, with
 * Hydra Mercenary (01101) and Hydra Bomber (01110) given Quickstrike and Teamwork (HYDRA) in the game's card pool, so
 * that the second one revealed has both keywords live with the first in play. No printed card has both yet, so the card's keywords are the
 * one patched thing; the choice itself is the engine's.
 */
import { applyCommand, type Command, type GameState, type PendingChoice } from "@mc/engine";
import { cardId, glossaryEntry, trait } from "@mc/content";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { setArtLanguage } from "../art/art-source.js";
import { GLOSSARY_ES } from "../content/glossary-es.js";
import { POOL_DEPS } from "../content/pool.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startRetaliateOrderGame } from "../store/dev-retaliate-order-game.js";
import { SessionStore } from "../store/session-store.js";
import { confirmWordsOf, knownActionWords } from "./choice-confirm-words.js";
import { promptTitleOf } from "./choice-source.js";
import { loadCardText, resetCardTextForTest } from "./card-text.js";
import { choiceSourcePanelOf } from "./choice-source-panel.js";
import { firstSentence, keywordOrderTilesOf } from "./keyword-order-choice.js";
import { optionLabelOf } from "./names.js";

const run = (state: GameState, command: Command): GameState => {
  const result = applyCommand(state, command, POOL_DEPS);
  if (!result.ok) throw new Error(`${command.type} rejected: ${result.error.message}`);
  return result.state;
};
const answerDefault = (state: GameState): GameState => {
  const choice = state.pendingChoice!;
  return run(state, {
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.choiceId,
    selectedOptionIds: choice.options.slice(0, choice.minSelections).map((option) => option.optionId),
  });
};

afterEach(() => {
  setArtLanguage("en");
  resetCardTextForTest();
  vi.unstubAllGlobals();
});
const inSpanish = (): void => {
  vi.stubGlobal("__CARD_LANGS__", "en,es");
  setArtLanguage("es");
};

let asked: { state: GameState; choice: PendingChoice } | null = null;

beforeAll(async () => {
  const core = new EngineSessionCore();
  const started = await core.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "tigra-aggression" }],
    seed: 11,
    // Round 1: a boost card, then Hydra Mercenary revealed; round 2: a boost card, then Hydra Bomber.
    stack: { encounter: ["01098", "01101", "01104", "01110"].map(cardId) },
  });
  const base = { ...started.snapshot.state, cardPool: started.cardPool } as GameState;
  const both = [{ name: "quickstrike" }, { name: "teamwork", sharedTrait: trait("HYDRA") }];
  let state: GameState = {
    ...base,
    cardPool: {
      ...base.cardPool,
      "01101": { ...base.cardPool["01101"]!, keywords: both },
      "01110": { ...base.cardPool["01110"]!, keywords: both },
    },
  } as GameState;
  // A quickstrike attack is made on a hero, not an alter-ego: Tigra flips once the opening mulligan is answered.
  while (state.pendingChoice) state = answerDefault(state);
  state = run(state, { type: "changeForm", playerId: state.players[0]!.playerId });
  for (let guard = 0; guard < 400 && !asked; guard++) {
    if (state.pendingChoice) {
      if (state.pendingChoice.prompt.kind === "orderKeywords") asked = { state, choice: state.pendingChoice };
      else state = answerDefault(state);
      continue;
    }
    if (state.outcome || state.round > 3) break;
    // Anything the table asks of the active player: end the hero phase and let the villain phase run.
    state = run(state, { type: "endTurn", playerId: state.players[0]!.playerId } as Command);
  }
}, 120_000);

describe("the keyword-order choice tiles", () => {
  test("the staged choice is the engine's own, with both keywords as options on the one minion", () => {
    expect(asked, "the engine asked which keyword resolves first").not.toBeNull();
    expect(asked!.choice.options.map((o) => o.optionId)).toEqual(["quickstrike", "teamwork"]);
    expect(new Set(asked!.choice.options.map((o) => (o.ref.kind === "card" ? o.ref.instanceId : null))).size).toBe(1);
  });

  test("each option reads as its keyword and one line from the glossary, and the minion's face is the one source card", () => {
    const { state, choice } = asked!;
    const tiles = keywordOrderTilesOf(choice)!;
    expect([...tiles.values()].map((t) => t.name)).toEqual(["Quickstrike", "Teamwork"]);
    for (const tile of tiles.values()) {
      const entry = glossaryEntry(tile.optionId as "quickstrike" | "teamwork")!;
      expect(tile.line).toBe(firstSentence(entry.definition));
      expect(tile.line.length).toBeGreaterThan(20);
    }
    expect(tiles.get("quickstrike")!.line).toMatch(/attacks the hero it just engaged/);
    expect(tiles.get("teamwork")!.line).toMatch(/activates against that same player/);
    const panel = choiceSourcePanelOf(state, choice, choice.playerId, POOL_DEPS);
    expect(panel?.name).toBe("Hydra Bomber");
  });

  test("orderLoopKeywords: each option reads as the keyword its label names, with its glossary line", () => {
    // The engine's shape (`releaseLoopFrames`): options by index, labelled "<Keyword>: <minion>", each ref the minion.
    const loop: PendingChoice = {
      ...asked!.choice,
      prompt: { kind: "orderLoopKeywords" },
      options: [
        { ...asked!.choice.options[0]!, optionId: "0", label: "Quickstrike: Hydra Bomber" },
        { ...asked!.choice.options[1]!, optionId: "1", label: "Teamwork: Hydra Bomber" },
      ],
    };
    const tiles = keywordOrderTilesOf(loop)!;
    expect([...tiles.keys()]).toEqual(["0", "1"]);
    // The keyword is the tile's name and the minion its own line; one minion's two keywords share that line.
    expect([...tiles.values()].map((t) => t.name)).toEqual(["Quickstrike", "Teamwork"]);
    expect([...tiles.values()].map((t) => t.subject)).toEqual(["Hydra Bomber", "Hydra Bomber"]);
    expect(tiles.get("0")!.line).toBe(firstSentence(glossaryEntry("quickstrike")!.definition));
    expect(tiles.get("1")!.line).toBe(firstSentence(glossaryEntry("teamwork")!.definition));
  });

  test("in Spanish, the keyword's name and its glossary line are Spanish, in a loop's order too", () => {
    inSpanish();
    const { choice } = asked!;
    const loop: PendingChoice = {
      ...choice,
      prompt: { kind: "orderLoopKeywords" },
      options: choice.options.map((option) => ({ ...option, label: `${option.label}: Hydra Bomber` })),
    };
    for (const each of [choice, loop]) {
      expect([...keywordOrderTilesOf(each)!.values()].map(({ name, line }) => [name, line])).toEqual([
        ["Ataque veloz", firstSentence(GLOSSARY_ES["quickstrike"]!.definition)],
        ["Trabajo en equipo", firstSentence(GLOSSARY_ES["teamwork"]!.definition)],
      ]);
    }
  });

  test("any other choice has no tiles", () => {
    expect(keywordOrderTilesOf({ ...asked!.choice, prompt: { kind: "orderPlayers" } as never })).toBeNull();
  });

  test("firstSentence stops at the first full stop followed by a space", () => {
    expect(firstSentence("One thing. Another thing.")).toBe("One thing.");
    expect(firstSentence("No stop")).toBe("No stop");
  });
});

describe("retaliate that waited for Gang-Up (01189) to finish (#1827)", () => {
  /** Black Panther (Retaliate 1) with two Hydra Mercenaries engaged, as Gang-Up finishes (the dev game). */
  async function ganged(): Promise<{ state: GameState; choice: PendingChoice }> {
    const store = new SessionStore(new LocalEngineHost());
    await (
      await startRetaliateOrderGame(store)
    )();
    const state = store.state.game!;
    return { state, choice: state.pendingChoice! };
  }

  test("each retaliate reads as who strikes whom, in both languages, and two alike say which attack", async () => {
    const { state, choice } = await ganged();
    const tiles = () => [...keywordOrderTilesOf(choice, state)!.values()];
    expect(tiles().map(({ name, subject, line }) => [name, subject, line])).toEqual([
      ["Retaliate 1", "Black Panther (T'Challa)", "Deals 1 damage to Rhino."],
      ["Retaliate 1", "Black Panther (T'Challa)", "Deals 1 damage to Hydra Mercenary, for attack 2."],
      ["Retaliate 1", "Black Panther (T'Challa)", "Deals 1 damage to Hydra Mercenary, for attack 3."],
    ]);
    // The tile's hover shows the attacker that takes the damage.
    expect(tiles().map((tile) => tile.instanceId)).toEqual(
      choice.options.map((o) => (o.ref.kind === "card" ? o.ref.instanceId : null)),
    );
    inSpanish();
    await loadCardText("es");
    expect(tiles().map(({ name, subject, line }) => [name, subject, line])[1]).toEqual([
      "Represalia 1",
      "Pantera Negra (T'Challa)",
      "Inflige 1 de daño a Mercenario de Hydra, por el ataque 2.",
    ]);
  });

  test("an attack that was ignored still counts in the number a tile gives", async () => {
    const { state, choice } = await ganged();
    if (choice.prompt.kind !== "orderKeywords") throw new Error("not an order of keywords");
    const later = choice.prompt.retaliates!.map((of) => ({ ...of, attack: of.attack! + 1 }));
    const tiles = keywordOrderTilesOf({ ...choice, prompt: { ...choice.prompt, retaliates: later } }, state)!;
    expect([...tiles.values()][1]!.line).toBe("Deals 1 damage to Hydra Mercenary, for attack 3.");
  });

  test("the sheet asks for an order of effects, not for a keyword or for cards", async () => {
    const { state, choice } = await ganged();
    const title = () => promptTitleOf(choice.prompt, POOL_DEPS, choice, state);
    const confirm = (count: number) => {
      const picked = choice.options.slice(0, count).map((option) => option.optionId);
      return confirmWordsOf(state, choice, picked, (option) => option.label, POOL_DEPS);
    };
    expect(title()).toBe("Order these effects");
    expect(knownActionWords(state, choice, POOL_DEPS)).toBe("Pick 3 effects in order");
    expect([confirm(0), confirm(1), confirm(3)]).toEqual(["Pick 3 effects in order", "Pick 2 more", "Confirm order"]);
    // Quickstrike against teamwork alone keeps its question.
    expect(promptTitleOf(asked!.choice.prompt, POOL_DEPS, asked!.choice, asked!.state)).toBe(
      "Choose which keyword resolves first",
    );
    inSpanish();
    expect([title(), confirm(0)]).toEqual(["Ordena estos efectos", "Elige 3 efectos en orden"]);
  });

  test("where an option is a line of words, two attackers of one name say which attack, in both languages", async () => {
    const { state, choice } = await ganged();
    const labels = () => choice.options.map((option) => optionLabelOf(state, option));
    expect(labels()).toEqual([
      "Black Panther's Retaliate 1 against Rhino",
      "Black Panther's Retaliate 1 against Hydra Mercenary (attack 2)",
      "Black Panther's Retaliate 1 against Hydra Mercenary (attack 3)",
    ]);
    inSpanish();
    await loadCardText("es");
    expect(labels()).toEqual([
      "Represalia 1 de Pantera Negra contra Rino",
      "Represalia 1 de Pantera Negra contra Mercenario de Hydra (ataque 2)",
      "Represalia 1 de Pantera Negra contra Mercenario de Hydra (ataque 3)",
    ]);
  });

  test("a held toughness reads as its character getting a tough status card", async () => {
    const { state, choice } = await ganged();
    const ref = choice.options[1]!.ref;
    const instanceId = ref.kind === "card" ? ref.instanceId : ("" as never);
    const withToughness: PendingChoice = {
      ...choice,
      options: [...choice.options, { optionId: `toughness:${instanceId}`, label: "Toughness: Hydra Mercenary", ref }],
    };
    expect(keywordOrderTilesOf(withToughness, state)!.get(`toughness:${instanceId}`)).toMatchObject({
      name: "Toughness",
      subject: "Hydra Mercenary",
      instanceId,
      line: "Gets a tough status card.",
    });
  });
});
