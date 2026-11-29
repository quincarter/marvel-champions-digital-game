/**
 * Set up the table's use of the one `FeatureRelay`: a press whose action is already a `SetupEventDetail` passes as it is;
 * a bare string is an option card's action (`applySetupOption`).
 */
import type { ReactiveControllerHost } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { type SetupEventDetail } from "./setup-events.types.js";
import { SETUP_FEATURE } from "./setup-events.feature.js";

/** What a pressed action means to the screen (null: nothing). */
export function setupDetailOf(action: unknown): SetupEventDetail | null {
  if (typeof action === "string") return { type: "option", action };
  if (typeof action === "object" && action !== null && "type" in action) return action as SetupEventDetail;
  return null;
}

/** Relays the controls' presses inside `host` as `mc-setup`. */
export const setupRelay = (host: ReactiveControllerHost & HTMLElement): FeatureRelay<SetupEventDetail> =>
  new FeatureRelay<SetupEventDetail>(host, SETUP_FEATURE, { detailOf: setupDetailOf });
