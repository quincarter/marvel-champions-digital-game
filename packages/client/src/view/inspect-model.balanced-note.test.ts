/**
 * Issue #1655: a card the Balanced house rule changes says "Balanced" on Inspect (and on the hover popover, which reads
 * the same model), so the reading is named even where the picture on screen is the printed one.
 */
import { afterEach, describe, expect, test } from "vitest";
import { CARDS_BY_ID, POOL_DEPS } from "../content/pool.js";
import { setShownBalancedScans } from "../art/art-source.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { cardFaceOf } from "../scenes/inspect/card-model.js";
import { SessionStore } from "../store/session-store.js";
import { cardInspectModel, inspectModel } from "./inspect-model.js";

const collector = CARDS_BY_ID.get("16070")!;
const STAGE = { kind: "villainStage", sideIndex: 0, stageIndex: 0 } as const;

afterEach(() => {
  setShownBalancedScans(new Set());
  useEnglish();
});

describe("the Balanced note", () => {
  test("names a card the Balanced rule changes, in the app's language, and reaches the card face", () => {
    setShownBalancedScans(new Set(["16070"]));
    const model = cardInspectModel(collector, STAGE);
    expect(model.balancedNote).toBe("Balanced");
    expect(cardFaceOf(model, { picture: null, artAspect: 1.4, largeText: false }).houseRule).toBe("Balanced");
    useSpanish();
    expect(cardInspectModel(collector, STAGE).balancedNote).toBe("Equilibrada");
  });

  test("is on the villain in a game, as Inspect and the hover popover read it", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "infiltrate-the-museum",
      difficulty: "standard",
      players: [{ starterDeckId: "groot-protection" }],
      seed: 2026,
    });
    const game = store.state.game!;
    const villain = game.villains[0]!.instanceId;
    const read = () => inspectModel(game, villain, null, store.state.perspectiveId!, POOL_DEPS);
    expect(read().balancedNote).toBeUndefined();
    setShownBalancedScans(new Set(["16070"]));
    expect(read().balancedNote).toBe("Balanced");
  });

  test("is absent in a Normal game and on a card the rule leaves alone", () => {
    expect(cardInspectModel(collector, STAGE).balancedNote).toBeUndefined();
    setShownBalancedScans(new Set(["16070"]));
    const other = cardInspectModel(CARDS_BY_ID.get("16074")!, { kind: "front" });
    expect(other.balancedNote).toBeUndefined();
    expect(cardFaceOf(other, { picture: null, artAspect: 1.4, largeText: false }).houseRule).toBeNull();
  });
});
