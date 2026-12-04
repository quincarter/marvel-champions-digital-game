/**
 * The cards package's headless test driver, for packages that play games on a registry they build (the mod SDK's
 * sample-pack test): `import { playToOutcome } from "@mc/cards/testing"`.
 */
export { playToOutcome } from "./driver.js";
export type { DriverOptions, DriverResult } from "./driver.js";

// The state surgery and command helpers the mod SDK's targeted ability test (`abilityTest`) is built on.
export { applyOk, firstLegal, patchInstance, settle } from "./harness.js";
export type { Picker } from "./harness.js";
export { encounterCardInVillainArea, withDamage, withForm } from "./staging.js";
