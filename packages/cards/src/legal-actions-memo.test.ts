/**
 * #1365: Core Ultron with three heroes (the issue's crowded board), played twice from scratch with the state memos off
 * and on, must be the same game step for step (`testing/memo-compare.ts`, which also records the benchmark).
 */

import { CORE_DEPS, coreScenario } from "./core/index.js";
import { expectSameGame } from "./testing/memo-compare.js";

test("Core Ultron, three heroes: the same game with the memos on as with them off", () => {
  const config = coreScenario("ultron", {
    players: [
      { starterDeckId: "core-captain-marvel-leadership" },
      { starterDeckId: "core-iron-man-aggression" },
      { starterDeckId: "core-black-panther-protection" },
    ],
    seed: 2,
  });
  expectSameGame(config, CORE_DEPS, 400);
}, 600_000);
