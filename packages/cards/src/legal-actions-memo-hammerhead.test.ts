/**
 * #1365: Art Museum Heist against Hammerhead, with Chameleon in play for most of the game ("+X SCH, X the
 * highest THW among the other characters": the `highestStat` guard).
 * Jessica Jones, Falcon and Daredevil play it with every pack's abilities (`PLAYABLE_DEPS`, so the keyword-grant,
 * gained-ability, ignore and blank scans all run). Played twice from scratch with the state memos off and on, it must
 * be the same game step for step (`testing/memo-compare.ts`).
 */

import { PLAYABLE_DEPS, playableScenario } from "./playable/index.js";
import { expectSameGame } from "./testing/memo-compare.js";

test("Hammerhead with Chameleon in play: the same game with the memos on as with them off", () => {
  const config = playableScenario("art-museum-heist", {
    villainSetId: "hammerhead",
    players: [
      { starterDeckId: "jj-justice" },
      { starterDeckId: "falcon-leadership" },
      { starterDeckId: "fne-daredevil-justice" },
    ],
    seed: 6,
  });
  // Chameleon (60091) is in play for most of this game.
  expectSameGame(config, PLAYABLE_DEPS, 300, "60091");
}, 600_000);
