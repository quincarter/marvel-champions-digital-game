/**
 * The first-launch flow's controller and keyboard rules, as the page focus service's handlers: Start (and Enter with nothing
 * focused) presses the step's main button, B (and Escape) goes one step back, and the first step and the splash leave nothing,
 * as the flow ends by its own buttons.
 */
import type { FocusHandlers } from "../../../services/focus/focus-service.js";

/** The step's main button, the one Start presses. */
export const MEDIA_PRIMARY_STOP: Readonly<Record<string, string>> = {
  language: "next",
  table: "next",
  why: "next",
  parts: "download",
  splash: "play",
};

/**
 * Where a new step's focus starts: the control the step marks `data-first-stop` (the table picked, so coming Back does
 * not land on another), else its first.
 */
export function firstStopOf(
  stops: readonly { readonly id: string; readonly element?: Element | undefined }[],
): string | undefined {
  return (stops.find((stop) => stop.element?.hasAttribute("data-first-stop")) ?? stops[0])?.id;
}

export interface MediaSetupFocusHooks {
  /** The step now drawn, or null before the first one. */
  readonly step: () => string | null;
  /** One step back; false when there is none. */
  readonly goBack: () => boolean;
  readonly blocked: () => boolean;
  readonly padHeld: () => boolean;
}

export function mediaSetupFocusHandlers(order: readonly string[], hooks: MediaSetupFocusHooks): FocusHandlers {
  return {
    order,
    onCancel: () => void hooks.goBack(),
    primary: () => {
      const step = hooks.step();
      return step === null ? null : (MEDIA_PRIMARY_STOP[step] ?? null);
    },
    blocked: hooks.blocked,
    padHeld: hooks.padHeld,
  };
}
