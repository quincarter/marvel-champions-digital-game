/**
 * The game-over screen in Spanish: every outcome's text comes out of the Spanish catalog, with no English left over.
 * The English words listed below are the ones the debrief's own sentences are made of; a card's printed name is card
 * data and is not in the list.
 */
import type { GameOutcome, GameState, PlayerId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { emptyRecord, type GameRecord } from "../engine/game-record.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import type { SessionConfig } from "../engine/host.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { loadCardNames } from "./card-names.js";
import { loadCardText } from "./card-text.js";
import { achievementToastsOf, extrasToastsOf } from "./achievement-toast.js";
import { extrasNewsHeadline } from "./extras-news.js";
import { gameOverModel, newsParts, rematchActionsOf, type GameOverModel } from "./game-over-model.js";
import { difficultyLabelOf } from "./difficulty-label.js";

const CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 2026,
};

const ENGLISH =
  /\b(the|was|were|round|rounds|conceded|defeated|damage|stage|hit points|left|hero|heroes|thwart|dealt|wins|scheme|game|ended|played|placed|removed|cleared|table|run it back|same seed|extras|champion points|unlocked)\b/i;

/** Every string a model carries, for the scene to draw. */
function stringsOf(model: GameOverModel): string[] {
  const out: string[] = [];
  const walk = (value: unknown): void => {
    if (typeof value === "string") out.push(value);
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  const { villainInstanceId: _id, tone: _tone, ...rest } = model;
  walk(rest);
  return out;
}

describe("the game-over model in Spanish", () => {
  let base: GameState;
  let seat: PlayerId;
  let record: GameRecord;

  beforeAll(async () => {
    await Promise.all([loadCardNames("es"), loadCardText("es")]);
    const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
    const started = await core.start(CONFIG);
    seat = started.snapshot.state.players[0]!.playerId;
    let snapshot = started.snapshot;
    for (let step = 0; step < 10 && snapshot.state.pendingChoice; step++) {
      const choice = snapshot.state.pendingChoice;
      const dispatched = core.dispatch({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: choice.options.slice(0, choice.minSelections).map((option) => option.optionId),
      });
      if (!dispatched.ok) throw new Error(dispatched.error.message);
      snapshot = dispatched.snapshot;
    }
    base = { ...snapshot.state, cardPool: started.cardPool };
    const blank = emptyRecord();
    record = {
      ...blank,
      damageToEnemies: 7,
      threatRemoved: 3,
      threatPlaced: 9,
      damageToVillain: 5,
      seats: [{ playerId: seat, damage: 7, thwart: 3, cardsPlayed: 4, defeatedInRound: null }],
      rounds: [
        {
          round: 2,
          threatPlaced: 5,
          threatRemoved: 1,
          damageToVillain: 2,
          crisisBlocks: 1,
          heroesDefeated: [],
          villainStageAdvanced: true,
        },
      ],
      lastThreat: {
        schemeInstanceId: base.mainScheme.instanceId,
        amount: 2,
        sourceInstanceId: base.activeVillainId,
        againstPlayerId: seat,
        round: 2,
      },
      lastVillainDamage: {
        targetInstanceId: base.activeVillainId,
        sourceInstanceId: base.activeVillainId,
        amount: 3,
        round: 2,
      },
      lastEliminated: { playerId: seat, round: 2 },
    } as GameRecord;
  }, 60_000);

  const outcomes: readonly (readonly [string, () => GameOutcome])[] = [
    ["a concession", () => ({ result: "conceded", reason: "playerConceded", byPlayerId: seat })],
    ["a win", () => ({ result: "win", reason: "villainDefeated" })],
    ["several villains defeated", () => ({ result: "win", reason: "allVillainsDefeated" })],
    ["the scheme completing", () => ({ result: "loss", reason: "mainSchemeCompleted" })],
    ["every hero defeated", () => ({ result: "loss", reason: "allPlayersDefeated" })],
    ["the encounter deck running dry", () => ({ result: "loss", reason: "encounterDeckExhausted" })],
    [
      "a card's own text",
      () => ({ result: "loss", reason: "cardAbility", sourceInstanceId: base.mainScheme.instanceId }),
    ],
  ];

  test.each(outcomes)("%s reads in Spanish", (_name, outcome) => {
    const state: GameState = { ...base, outcome: outcome(), round: 3 };
    const model = gameOverModel(state, record, CONFIG, POOL_DEPS, "es");
    const english = stringsOf(model).filter((text) => ENGLISH.test(text));
    expect(english).toEqual([]);
    expect(model.meta).toContain("Ronda 3");
    expect(model.meta).toContain("Estándar");
    // Card and hero names are the Spanish ones where the table has them.
    expect(stringsOf(model).join(" ")).toMatch(/Spiderman|Rinoceronte|Rhino/);
  });

  test("a concession is worded as in the owner's screenshot, in Spanish", () => {
    const state: GameState = {
      ...base,
      outcome: { result: "conceded", reason: "playerConceded", byPlayerId: seat },
      round: 1,
    };
    const model = gameOverModel(state, record, CONFIG, POOL_DEPS, "es");
    expect(model.kicker).toBe("Partida abandonada");
    expect(model.headline).toBe("Spiderman abandonó");
    expect(model.summary).toMatch(
      /^La partida se abandonó en la ronda 1, con .* en la etapa I y con \d+ puntos de vida restantes\.$/,
    );
    expect(model.quickStats.map((stat) => stat.label)).toEqual(["Rondas", "Daño", "Intervención"]);
  });

  test("the news ribbon, the rematch buttons and the difficulty are Spanish", () => {
    expect(newsParts({ points: 2, unlocked: [] }, 3, "es")).toEqual(["+2 puntos de campeón", "3 nuevos en Extras"]);
    expect(newsParts(null, 1, "es")).toEqual(["1 nuevo en Extras"]);
    expect(rematchActionsOf(CONFIG, "es").map((action) => action.label)).toEqual([
      "Otra vez",
      "Misma semilla, mismas manos",
    ]);
    expect(difficultyLabelOf({ difficulty: "expert", modes: { heroic: 2, skirmish: {} } }, "es")).toBe(
      "Experto Heroico 2 Escaramuza",
    );
  });

  test("English is unchanged", () => {
    const state: GameState = {
      ...base,
      outcome: { result: "conceded", reason: "playerConceded", byPlayerId: seat },
      round: 1,
    };
    const model = gameOverModel(state, record, CONFIG, POOL_DEPS, "en");
    expect(model.kicker).toBe("Game conceded");
    expect(model.summary).toMatch(/^The game was given up in round 1, with .* at stage I and \d+ hit points left\.$/);
    expect(newsParts({ points: 2, unlocked: [] }, 3, "en")).toEqual(["+2 champion points", "3 new in Extras"]);
  });

  test("the main scheme is named in Spanish from the text table", () => {
    const state: GameState = { ...base, outcome: { result: "loss", reason: "mainSchemeCompleted" }, round: 3 };
    const model = gameOverModel(state, record, CONFIG, POOL_DEPS, "es");
    expect(model.summary).toContain("¡Allanamiento!");
    expect(model.summary).not.toContain("Break-In");
  });

  test("the ribbon names what a win opened in Spanish", () => {
    const parts = newsParts({ points: 5, unlocked: ["Wave 1", "The Rise of Red Skull", "Captain America"] }, 0, "es");
    expect(parts[0]).toBe("+5 puntos de campeón");
    expect(parts[1]).toMatch(/^Desbloqueado: Ciclo 1, La Tiranía de Cráneo Rojo, /);
    expect(parts[1]).not.toMatch(/Wave|Rise of|Captain America/);
  });

  test("the achievement and Extras popup reads in Spanish", () => {
    const stack = extrasToastsOf(
      [
        { title: "A", label: "x", music: true },
        { title: "B", label: "y", music: true },
        { title: "C", label: "z", music: true },
      ],
      "es",
    );
    expect(stack[0]).toMatchObject({ heading: "3 extras en el cofre", title: "Toca para verlos todos" });
    const achievements = achievementToastsOf(
      [
        { id: "a", name: "A", points: 10 },
        { id: "b", name: "B", points: 0 },
      ],
      "es",
    );
    expect(achievements[0]).toMatchObject({ heading: "2 logros desbloqueados", reward: "+10 puntos" });
    expect(achievements[0]!.items.map((line) => line.detail)).toEqual(["+10 puntos", "Conseguido"]);
    const song = { id: "m", tab: "music" as const, title: "Song" };
    expect(extrasNewsHeadline([song], "es").label).toBe("Canción nueva conseguida");
    expect(extrasNewsHeadline([song, { ...song, id: "n" }], "es")).toEqual({
      label: "2 canciones nuevas conseguidas",
      title: "Song y 1 más",
    });
  });
});
