import { CORE_DEPS } from "@mc/cards";
import { cardId, PLAYABLE_CARDS } from "@mc/content";
import { activeEncounterDeck, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { defaultGuidePrefs, type GuidePrefs } from "../guide/guide-prefs.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { tipsFor } from "./guide-tips.js";

let base: GameState;
let me: PlayerId;
let schemeId: InstanceId;

beforeAll(async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 3,
  });
  base = store.state.game!;
  me = store.state.perspectiveId!;
  schemeId = activeEncounterDeck(base).deck[0]!;
});

/** `printed` as a side scheme in the villain area (the board-model tests' surgery). */
function withSideScheme(printed: string): GameState {
  const card = PLAYABLE_CARDS.find((c) => c.id === printed)!;
  return {
    ...base,
    cardPool: { ...base.cardPool, [card.id]: card },
    instances: {
      ...base.instances,
      [schemeId]: { ...base.instances[schemeId]!, cardId: cardId(printed), threat: 3, facedownAs: null },
    },
    villainArea: [...base.villainArea, schemeId],
  };
}

/** Every tip the Full guide would show one after another on this table, in order. */
function allTips(game: GameState): readonly string[] {
  const seen: string[] = [];
  for (;;) {
    const prefs: GuidePrefs = { ...defaultGuidePrefs, level: "full", seenTips: seen };
    const [tip] = tipsFor({ game, lastEvents: [], perspectiveId: me }, CORE_DEPS, prefs);
    if (!tip) return seen;
    seen.push(tip.id);
  }
}

describe("tips for the icons on the table (#1518)", () => {
  test("a hazard icon gets its own tip, from the glossary", () => {
    expect(allTips(withSideScheme("01107"))).toContain("keyword:hazardIcon");
    expect(allTips(base)).not.toContain("keyword:hazardIcon");
  });

  test("a crisis icon is taught once, by its situation tip", () => {
    const tips = allTips(withSideScheme("01108"));
    expect(tips).toContain("situation:crisis");
    expect(tips).not.toContain("keyword:crisisIcon");
  });
});
