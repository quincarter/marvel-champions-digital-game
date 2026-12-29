import { activeVillain, comingActivations, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { inst, instancesOf, P1, P2, patchInstance, run, startCoreGame, toHero } from "../testing/harness.js";
import { CORE_DEPS } from "./index.js";
import { coreScenario } from "./setup.js";

/** Klaw against She-Hulk, in hero form, and Spider-Man, with every minion set down out of the way (surgery). */
function table(): GameState {
  const start = startCoreGame(
    coreScenario("klaw", {
      players: [{ starterDeckId: "core-she-hulk-aggression" }, { starterDeckId: "core-spider-man-justice" }],
      seed: 5,
    }),
  );
  const state = run(start, toHero());
  const kept = (id: InstanceId) => state.cardPool[inst(state, id).cardId]?.type !== "minion";
  return { ...state, players: state.players.map((p) => ({ ...p, playArea: p.playArea.filter(kept) })) };
}
const engaged = (state: GameState, minion: InstanceId, playerId: typeof P1): GameState =>
  patchInstance(
    {
      ...state,
      players: state.players.map((p) => (p.playerId === playerId ? { ...p, playArea: [...p.playArea, minion] } : p)),
    },
    minion,
    { faceup: true, engagedWith: playerId, controllerId: null },
  );

describe("what a table says is coming, with cards that change it in play", () => {
  it("counts Klaw alone, and says nothing once Whirlwind is engaged with the other player", () => {
    const state = table();
    const klaw = activeVillain(state).instanceId;
    expect(comingActivations(state, CORE_DEPS, P1)).toEqual({ activation: "attack", enemyIds: [klaw] });
    // "When Whirlwind attacks you, also resolve his attack against each other hero."
    const whirlwind = instancesOf(state, "01130")[0]!;
    expect(comingActivations(engaged(state, whirlwind, P2), CORE_DEPS, P1)).toBeNull();
    // Another Masters of Evil minion there changes nothing here.
    const melter = instancesOf(state, "01132")[0]!;
    expect(comingActivations(engaged(state, melter, P2), CORE_DEPS, P1)?.enemyIds).toEqual([klaw]);
  });

  it("says nothing while Ultron puts Drones into play as he attacks", () => {
    const start = startCoreGame(
      coreScenario("ultron", { players: [{ starterDeckId: "core-she-hulk-aggression" }], seed: 5 }),
    );
    expect(comingActivations(start, CORE_DEPS, P1)?.activation).toBe("scheme");
    expect(comingActivations(run(start, toHero()), CORE_DEPS, P1)).toBeNull();
  });

  it("says nothing on Assault on NORAD, whose threat in step one may bring a Drone before step two", () => {
    const start = startCoreGame(
      coreScenario("ultron", { players: [{ starterDeckId: "core-she-hulk-aggression" }], seed: 5 }),
    );
    const norad = { ...start, mainScheme: { ...start.mainScheme, stageIndex: 1 } };
    expect(comingActivations(norad, CORE_DEPS, P1)).toBeNull();
  });

  it("says nothing of attacks while Webbed Up is on the villain", () => {
    const state = table();
    const klaw = activeVillain(state).instanceId;
    const web = instancesOf(state, "01009")[0]!;
    const webbed = (on: GameState, enemy: InstanceId): GameState =>
      patchInstance(patchInstance(on, web, { faceup: true, attachedTo: enemy, controllerId: P2 }), enemy, {
        attachments: [...inst(on, enemy).attachments, web],
      });
    expect(comingActivations(webbed(state, klaw), CORE_DEPS, P1)).toBeNull();
    // On a minion engaged with the other player it stops nothing that comes at this one.
    const melter = instancesOf(state, "01132")[0]!;
    const elsewhere = webbed(engaged(state, melter, P2), melter);
    expect(comingActivations(elsewhere, CORE_DEPS, P1)?.enemyIds).toEqual([klaw]);
    expect(comingActivations(elsewhere, CORE_DEPS, P2)).toBeNull();
  });
});
