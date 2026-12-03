/**
 * `displayNameOf` names a card by the face or stage showing now (`currentName`), not its first face (issue #1135): a
 * main scheme that advanced keeps its instance and only moves `stageIndex` (`resolve/defeat.ts`), and a flipped card
 * only toggles `flipped`, so reading the printed card name offered "Basic Thwart Upgrade" while the log said "Improved
 * Thwart Upgrade". A card in play facedown as something else still has no name the table may read (RRG 1.8 "In Play and
 * Out of Play", p. 23; `facedown-display-name.test.ts`).
 */
import { cardId, flat, trait, type MainSchemeCard, type UpgradeCard } from "@mc/content";
import { describe, expect, it } from "vitest";
import { playerId, type InstanceId } from "./ids.js";
import { mustPlayer } from "./query.js";
import { candidateOption } from "./resolve/window.js";
import type { GameState } from "./state.js";
import { stubMainScheme, stubUpgrade } from "./testing/fixtures.js";
import { newGame } from "./testing/scenario.js";
import { displayNameOf } from "./visibility.js";

const p1 = playerId("p1");
const text = { printed: "", current: "" };

const stub = stubMainScheme({
  id: "two-stage-scheme",
  stages: [
    { startingThreat: flat(0), targetThreat: flat(40), acceleration: flat(0) },
    { startingThreat: flat(0), targetThreat: flat(40), acceleration: flat(0) },
  ],
});
const [stageOne, stageTwo] = stub.stages;
const SCHEME: MainSchemeCard = {
  ...stub,
  name: "The Crimson Cowl",
  stages: [
    { ...stageOne!, name: "The Crimson Cowl" },
    { ...stageTwo!, name: "Assault on NORAD" },
  ],
};

const UPGRADE: UpgradeCard = {
  ...stubUpgrade({ id: "thwart-upgrade", cost: 0 }),
  name: "Basic Thwart Upgrade",
  flipSide: { name: "Improved Thwart Upgrade", traits: [], keywords: [], text, abilities: [] },
};

const start = (): GameState => newGame({ mainScheme: SCHEME, extraCards: [UPGRADE], deck: [UPGRADE.id] });

const upgradeIn = (state: GameState): InstanceId =>
  Object.values(state.instances).find((i) => i.cardId === cardId(UPGRADE.id))!.instanceId;

/** The upgrade moved from wherever it is into p1's play area, with its instance patched. */
function inPlay(state: GameState, patch: Record<string, unknown>): { state: GameState; id: InstanceId } {
  const id = upgradeIn(state);
  const player = mustPlayer(state, p1);
  const without = (ids: readonly InstanceId[]) => ids.filter((x) => x !== id);
  const moved = {
    ...player,
    hand: without(player.hand),
    deck: without(player.deck),
    discard: without(player.discard),
    setAside: without(player.setAside),
    playArea: [...without(player.playArea), id],
  };
  return {
    id,
    state: {
      ...state,
      players: state.players.map((p) => (p.playerId === p1 ? moved : p)),
      instances: { ...state.instances, [id]: { ...state.instances[id]!, ...patch } },
    },
  };
}

const optionLabel = (state: GameState, id: InstanceId) =>
  candidateOption(state)({ instanceId: id, abilityId: "any" } as never).label;

describe("displayNameOf names the face or stage showing now (#1135)", () => {
  it("names an advanced main scheme by its current stage", () => {
    const state = start();
    const id = state.mainScheme.instanceId;
    expect(displayNameOf(state, id)).toBe("The Crimson Cowl");
    const advanced: GameState = { ...state, mainScheme: { ...state.mainScheme, stageIndex: 1 } };
    expect(displayNameOf(advanced, id)).toBe("Assault on NORAD");
    expect(optionLabel(advanced, id)).toBe("Assault on NORAD");
  });

  it("names a flipped upgrade by its flipped face", () => {
    const faceup = inPlay(start(), { faceup: true });
    expect(displayNameOf(faceup.state, faceup.id)).toBe("Basic Thwart Upgrade");
    const flipped = inPlay(start(), { faceup: true, flipped: true });
    expect(displayNameOf(flipped.state, flipped.id)).toBe("Improved Thwart Upgrade");
    expect(optionLabel(flipped.state, flipped.id)).toBe("Improved Thwart Upgrade");
  });

  it("still gives a card in play facedown as something else no name, whichever face is up", () => {
    const role = { kind: "minion", traits: [trait("Drone")] } as const;
    for (const flipped of [false, true]) {
      const facedown = inPlay(start(), { faceup: false, flipped, facedownAs: role });
      expect(displayNameOf(facedown.state, facedown.id)).toBe("Drone minion");
      expect(optionLabel(facedown.state, facedown.id)).toBe("Drone minion");
    }
  });
});
