/** `@mc/ui/tap`: the tap rule and the one activation path (`shared/tap.ts`, `shared/press/activation.ts`), with none of the components. */
export { cancelPressesWithin, onHold, onTap, HOLD_MS, HOLD_SLOP_PX, TAP_SLOP_PX } from "../shared/tap.js";
export { bindActivation } from "../shared/press/activation.js";
export type { Activation, ActivationOptions, ActivationSource } from "../shared/press/activation.js";
