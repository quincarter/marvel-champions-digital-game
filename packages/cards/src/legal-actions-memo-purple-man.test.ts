/**
 * #1365: Art Museum Heist against Purple Man (each boost card from his set gains a Boost ability,
 * `gainsAbility`; Falcon gains a response the same way).
 * Jessica Jones, Falcon and Daredevil play it with every pack's abilities (`PLAYABLE_DEPS`, so the keyword-grant,
 * gained-ability, ignore and blank scans all run). Played twice from scratch with the state memos off and on, it must
 * be the same game step for step (`testing/memo-compare.ts`).
 */

import { PLAYABLE_DEPS, playableScenario } from "./playable/index.js";
import { expectSameGame } from "./testing/memo-compare.js";

test("Purple Man: the same game with the memos on as with them off", () => {
  const config = playableScenario("art-museum-heist", {
    villainSetId: "purple_man",
    players: [
      { starterDeckId: "jj-justice" },
      { starterDeckId: "falcon-leadership" },
      { starterDeckId: "fne-daredevil-justice" },
    ],
    seed: 6,
  });
  expectSameGame(config, PLAYABLE_DEPS, 300, "60097");
}, 600_000);
