/** A press while the table's motion runs (`setup-deal.ts`): it finishes the motion and does nothing else. */

import type { GamepadIntent } from "../../view/gamepad.js";

export function pressOverMotion(
  intent: GamepadIntent,
  input: { readonly focus: string | null; readonly keyHeld: boolean },
  act: { openPause(): void; finish(): void },
): void {
  // Escape and B are the keyboard's and pad's way to Pause, motion or not. Opened first: finishing a closing table
  // hands over to the Board, which keeps a Pause already open and would lose the press otherwise.
  if (intent === "pause" || (intent === "cancel" && input.focus === null)) act.openPause();
  if (!input.keyHeld) act.finish();
}
