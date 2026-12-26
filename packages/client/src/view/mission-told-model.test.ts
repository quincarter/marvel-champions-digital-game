import { describe, expect, test } from "vitest";
import { applyCommand, type Command, type GameEvent, type GameState } from "@mc/engine";
import { CampaignService } from "../campaign/campaign-service.js";
import { seedMtsComposed } from "../campaign/dev-fixtures.js";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { MemoryCampaignStorage } from "../engine/campaign-storage.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { toldBattleOf, toldNoteOf, toldNotesOf, type ToldSource } from "./mission-told-model.js";
import { missionGuideOf } from "./mission-guide.js";

const cardPool = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));
const config = { scenarioId: "ebony-maw", campaign: { campaignId: "mts", nodeId: "ebony-maw" } };

/** Ebony Maw at the start of the run, the opening choices answered: a battle past setup. */
async function battle(): Promise<GameState> {
  const service = new CampaignService({
    storage: new MemoryCampaignStorage(),
    campaignDeps: { pool: cardPool },
    engineDeps: POOL_DEPS,
  });
  const composed = await seedMtsComposed(service, "fresh");
  const started = await new EngineSessionCore({ storage: new MemoryGameStorage() }).start(
    service.launchConfig(composed),
  );
  let state = { ...started.snapshot.state, cardPool } as GameState;
  for (let choice = state.pendingChoice; choice; choice = state.pendingChoice) {
    const command: Command = {
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: choice.options.slice(0, choice.minSelections).map((option) => option.optionId),
    };
    const result = applyCommand(state, command, POOL_DEPS);
    if (!result.ok) throw new Error(JSON.stringify(result.error));
    state = result.state;
  }
  return state;
}

const created = [{ type: "gameCreated" }] as unknown as GameEvent[];
const held = (game: GameState, commands: readonly (readonly GameEvent[])[], version = commands.length): ToldSource => ({
  game,
  config,
  version,
  creationEvents: created,
  commandTrail: commands.map((events) => ({ events })),
  lastEvents: commands.at(-1) ?? created,
  resumedHistory: [],
});
const clearPad = [{ type: "schemeDefeated", instanceId: "x", cardId: "21180a" } as unknown as GameEvent];
const breach = [{ type: "mainSchemeAdvanced", stageIndex: 1 } as GameEvent];
const notes = (source: ToldSource) => {
  const told = toldBattleOf(source);
  return told ? toldNotesOf(told) : [];
};

describe("what the battle has told", () => {
  test("nothing in a one-off or during setup, then each note, newest first, and an undo takes one back", async () => {
    const game = await battle();
    expect(notes({ ...held(game, []), config: { scenarioId: "ebony-maw", campaign: null } })).toEqual([]);
    expect(notes(held({ ...game, step: { phase: "setup" } } as unknown as GameState, []))).toEqual([]);

    const one = notes(held(game, []));
    expect(one).toHaveLength(1);
    expect(one[0]!.citation).toMatch(/^MC21 /);

    const two = notes(held(game, [clearPad]));
    expect(two).toHaveLength(2);
    expect(two[0]!.text).toContain("Cosmo");
    expect(two[1]).toEqual(one[0]);

    const three = notes(held(game, [clearPad, breach]));
    expect(three.slice(1)).toEqual(two);
    expect(notes(held(game, [clearPad, breach], 1))).toEqual(two);
  }, 60_000);

  test("nothing where the log holds only part of the past: a watched game", async () => {
    const game = await battle();
    const watched = { ...held(game, [clearPad, breach]), commandTrail: [], creationEvents: null };
    expect(toldBattleOf({ ...watched, version: 5 })).toBeNull();
  }, 60_000);

  test("names whoever is the first player in general words", async () => {
    const { game, beats } = toldBattleOf(held(await battle(), []))!;
    const [told] = beats;
    const note = (text: string) =>
      toldNotesOf({ game, beats: [{ ...told!, beat: { ...told!.beat, note: text } }] })[0]!.text;
    expect(note("Venom is {first}'s ally. {first} controls him.")).toBe(
      "Venom is the first player's ally. The first player controls him.",
    );
    useSpanish();
    const spanish = [note("Veneno es el Aliado de {first}."), note("Dáselo a {first}.")];
    useEnglish();
    expect(spanish).toEqual(["Veneno es el Aliado del jugador inicial.", "Dáselo al jugador inicial."]);
  }, 60_000);

  test("the note the guide was opened from stands over the mission's points, which do not all repeat it", async () => {
    const told = toldBattleOf(held(await battle(), [clearPad]))!;
    const pressed = toldNoteOf(told, "maw-cosmo")!;
    expect(pressed.text).toContain("Win this issue and Cosmo is with you again");
    expect(toldNoteOf(told, "maw-breach"), "not told yet").toBeNull();
    const bare = { pages: null, book: null, campaign: null, scenarioId: "ebony-maw", schemes: [] };
    const points = [{ id: "a", title: "Spells count down", text: "They do.", items: [] }];
    const [section] = missionGuideOf({ ...bare, differences: points, pressed });
    expect(section!.blocks.map((block) => "text" in block && block.text)).toEqual([
      `${pressed.text} (${pressed.citation})`,
      "Spells count down",
      "They do.",
    ]);
  }, 60_000);

  test("is worded in the language now, and is the guide's section after what's different", async () => {
    const told = toldBattleOf(held(await battle(), [clearPad]))!;
    const english = toldNotesOf(told);
    useSpanish();
    const spanish = toldNotesOf(told);
    useEnglish();
    expect(spanish[0]!.text).not.toBe(english[0]!.text);
    const guide = missionGuideOf({
      scenarioId: "ebony-maw",
      pages: null,
      book: null,
      campaign: null,
      schemes: [],
      differences: [{ id: "a", title: "A", text: "B", items: [], page: "MC21 p. 6" }],
      told: english,
    });
    expect(guide.map((section) => section.title)).toEqual(["What's different in this mission", "Told in this battle"]);
    expect(guide[1]!.blocks[0]!.text).toBe(`${english[0]!.text} (${english[0]!.citation})`);
  }, 60_000);
});
