import type { GameState, LogValue } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { seedComposedAfter, seedFreshRun } from "../campaign/dev-fixtures.js";
import {
  battlesOf,
  beatVillain,
  cards,
  clear,
  everyIssue,
  flag,
  hurt,
  type Played,
  reveal,
  withLog,
  fill,
  heroForm,
  first,
  patch,
  play,
} from "./battle-story-testing.js";
import { beatsTold } from "./battle-story-model.js";

const NODES = ["sabretooth", "project-wideawake", "master-mold", "mansion-attack", "magneto"] as const;
const {
  at,
  lines,
  opening: opens,
  setup,
  stageLines,
} = battlesOf("mut_gen", async (service, wins: number) =>
  seedComposedAfter(service, await seedFreshRun(service, "mut_gen"), wins),
);
type LogEntries = Readonly<Record<string, LogValue>>;
const openingWith = (game: GameState, node: string, shared: LogEntries) => opens(withLog(game, shared), node);
/** The main scheme filled by hand, so its next stage is revealed. */
const advance = (game: GameState) => fill(game, game.mainScheme.instanceId);

let setups: Record<(typeof NODES)[number], Played>;
let battles: Record<(typeof NODES)[number], GameState>;
beforeAll(async () => {
  ({ setups, battles } = await everyIssue(NODES, setup));
}, 120_000);

describe("Mutant Genesis's battle lines", () => {
  test("Sabretooth: the senator found, the police won over", () => {
    const game = battles.sabretooth;
    expect(openingWith(game, "sabretooth", {})).toEqual(["sabretooth-opening", "sabretooth-role"]);
    expect(lines("sabretooth", clear(game, "32065a"))).toEqual(["sabretooth-found"]);
    expect(lines("sabretooth", clear(game, "32171a"))).toEqual(["sabretooth-police"]);
  });

  test("Sabretooth: Medical Emergency cleared and Mystique beaten, once the villain phase has brought them", () => {
    const emergency = reveal(battles.sabretooth, "32071");
    expect(lines("sabretooth", clear(emergency.state, "32071"))).toContain("sabretooth-medical");
    const mystique = reveal(battles.sabretooth, "32080");
    expect(lines("sabretooth", hurt(mystique.state, "32080", 9))).toContain("sabretooth-mystique");
  });

  test("Project Wideawake: Jubilee and Magneto join, and the upgrade line follows the log", () => {
    const game = battles["project-wideawake"];
    const opening = (earned: boolean) => openingWith(game, "project-wideawake", { frightenedPolice: flag(earned) });
    expect(opening(true)).toEqual(["wideawake-opening", "wideawake-upgrade"]);
    expect(opening(false)).toEqual(["wideawake-opening", "wideawake-no-upgrade"]);
    const joined = clear(game, "32088a");
    expect(lines("project-wideawake", joined)).toEqual(["wideawake-jubilee"]);
    expect(lines("project-wideawake", hurt(joined.state, "32088b", 3))).toContain("wideawake-jubilee-down");
    expect(lines("project-wideawake", clear(game, "32172a"))).toEqual(["wideawake-magneto"]);
    expect(lines("project-wideawake", clear(game, "32100"))).toEqual(["wideawake-captive"]);
  });

  test("an ally who is one of the heroes is never said to have joined", () => {
    const game = battles["project-wideawake"];
    const heroNamed = (name: string) => {
      const hero = Object.values(game.cardPool).find((card) => card.type === "hero_identity" && card.name === name)!;
      const { identity, playerId } = first(game);
      const players = game.players.map((seat) =>
        seat.playerId === playerId ? { ...seat, identity: { ...identity, cardId: hero.id } } : seat,
      );
      return patch({ ...game, players }, identity.instanceId, { cardId: hero.id });
    };
    // The hero is on the table under that name, so the engine keeps the ally out.
    expect(lines("project-wideawake", clear(heroNamed("Jubilee"), "32088a"))).toEqual(["wideawake-jubilee-here"]);
    expect(lines("project-wideawake", clear(heroNamed("Magneto"), "32172a"))).toEqual(["wideawake-magneto-here"]);
    // Eliminated before the scheme falls, that hero keeps nobody out and the ally comes.
    const without = (name: string): GameState => {
      const full = heroNamed(name);
      const { playerId, identity } = first(full);
      const adjustment = { kind: "damage", instanceId: identity.instanceId, amount: 99 } as const;
      const { state } = play(full, { type: "adjust", playerId, adjustment });
      expect(state.players.find((seat) => seat.playerId === playerId)?.eliminated).toBe(true);
      return heroForm(state);
    };
    expect(lines("project-wideawake", clear(without("Jubilee"), "32088a"))).toEqual(["wideawake-jubilee"]);
    expect(lines("project-wideawake", clear(without("Magneto"), "32172a"))).toEqual(["wideawake-magneto"]);
    const mirror = { ...battles.magneto, players: heroNamed("Magneto").players };
    expect(openingWith(mirror, "magneto", {})[0]).toBe("magneto-opening-mirror");
    expect(openingWith(battles.magneto, "magneto", {})[0]).toBe("magneto-opening");
    // Eliminated only later, he was here when it opened: reading the log again must not find the other line.
    const { playerId } = first(mirror);
    const lost = [{ type: "playerEliminated", playerId } as const];
    const players = mirror.players.map((seat) => (seat.playerId === playerId ? { ...seat, eliminated: true } : seat));
    const fallen = { ...mirror, players };
    const reread = beatsTold({ entries: [[], lost], whole: true }, fallen, at("magneto"));
    expect(reread[0]?.id).toBe("magneto-opening-mirror");
  });

  test("Master Mold: who came along, the prisoners, and the second stage", () => {
    const game = battles["master-mold"];
    const opening = (shared: LogEntries) => openingWith(game, "master-mold", shared)[1];
    expect(opening({ jubilee: flag(true), captives: cards("32089") })).toBe("mold-jubilee");
    expect(opening({ jubilee: flag(false), captives: cards("32089") })).toBe("mold-captives");
    expect(opening({ jubilee: flag(false), captives: cards(), enemyOfMyEnemy: flag(true) })).toBe("mold-upgrade");
    expect(lines("master-mold", clear(game, "32173a"))).toEqual(["mold-prisoners"]);
    expect(lines("master-mold", advance(game))).toEqual(["mold-agenda"]);
  });

  test("Mansion Attack: each room as it comes, the next raider, and nothing once the last one falls", () => {
    const game = battles["mansion-attack"];
    const opening = (shared: LogEntries) => openingWith(game, "mansion-attack", shared)[1];
    expect(opening({ heldAllies: cards("32012"), jubilee: flag(true) })).toBe("mansion-lost");
    expect(opening({ heldAllies: cards(), jubilee: flag(true) })).toBe("mansion-jubilee");
    expect(lines("mansion-attack", clear(game, "32174a"))).toEqual(["mansion-defenses"]);
    const rooms = {
      "The Atrium": ["mansion-atrium"],
      "The Cafeteria": ["mansion-cafeteria"],
      "The Basketball Court": ["mansion-court"],
      "The Courtyard": ["mansion-courtyard"],
    };
    // The order is shuffled, so each room's own line is asked for by name; setup reveals the first room.
    expect(stageLines(game, "mansion-attack")).toEqual(rooms);
    const [dealt, ...others] = lines("mansion-attack", setups["mansion-attack"]);
    expect(others).toEqual([]);
    const [room, ...more] = lines("mansion-attack", advance(game));
    expect(more).toEqual([]);
    expect(Object.values(rooms).flat()).toEqual(expect.arrayContaining([dealt, room]));
    expect(room).not.toBe(dealt);
    const next = beatVillain(game);
    expect(next.state.activeVillainId).not.toBe(game.activeVillainId);
    expect(lines("mansion-attack", next)).toEqual(["mansion-next"]);
    const won = beatVillain(next.state);
    expect(won.state.outcome?.result).toBe("win");
    expect(lines("mansion-attack", won)).toEqual([]);
  });

  test("Magneto: the three side schemes in turn, his fortress, and both later stages", () => {
    const game = battles.magneto;
    const opening = (shared: LogEntries) => openingWith(game, "magneto", shared)[1];
    expect(opening({ futurePast: cards("32166", "32167", "32168"), jubilee: flag(true) })).toBe("magneto-future");
    expect(opening({ futurePast: cards("32166"), jubilee: flag(true) })).toBe("magneto-jubilee");
    const boarded = clear(game, "32144a");
    expect(lines("magneto", boarded)).toEqual(["magneto-boarded"]);
    // Everything the log can bring at once: the mission's own line and one more.
    const everything = {
      futurePast: cards("32166", "32167", "32168"),
      jubilee: flag(true),
      surpriseAttack: flag(true),
    };
    expect(openingWith(game, "magneto", everything)).toEqual(["magneto-opening", "magneto-future"]);
    const sabotaged = clear(boarded.state, "32144b");
    expect(lines("magneto", sabotaged)).toEqual(["magneto-sabotaged"]);
    expect(lines("magneto", clear(sabotaged.state, "32145a"))).toEqual(["magneto-strain"]);
    expect(lines("magneto", clear(game, "32175a"))).toEqual(["magneto-fortress"]);
    const factory = advance(game);
    expect(lines("magneto", factory)).toEqual(["magneto-factory"]);
    expect(lines("magneto", advance(factory.state))).toEqual(["magneto-rule"]);
  });
});
