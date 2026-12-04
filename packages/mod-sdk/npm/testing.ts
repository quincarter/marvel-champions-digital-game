/**
 * `<sdk>/testing`: what a pack's own tests use. `smokeTestPack` is `mc-pack test`; `playToOutcome` is the greedy
 * headless driver it runs, for a test that sets up its own game (`cardPoolWithPack`, `gameDepsWithPack`). `abilityTest`
 * is the targeted test of one ability: a real engine game, a staged situation, real commands, prompts answered by
 * label and the legal actions to read (issue #1185).
 */
export { AbilityTest, abilityTest } from "../src/ability-test.ts";
export type {
  AbilityCostPicks,
  AbilityStatus,
  AbilityTestForm,
  AbilityTestOptions,
  AbilityTestSeat,
  AbilityTestSeatOptions,
  OptionMatcher,
  PlayOptions,
} from "../src/ability-test.ts";
export { validatePackDeck } from "../src/deck-check.ts";
export { SMOKE_BASE_DECK, SMOKE_SCENARIOS, smokeTestPack } from "../src/smoke.ts";
export type { SmokeGame, SmokeOptions, SmokeResult } from "../src/smoke.ts";
export { playToOutcome } from "@mc/cards/testing";
export type { DriverOptions, DriverResult } from "@mc/cards/testing";
