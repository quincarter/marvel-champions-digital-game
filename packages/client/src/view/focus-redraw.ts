/**
 * Whether a keyboard or pad focus step changes anything but the ring and its legend. Most steps do not, and drawing
 * the whole table again for them costs a long frame each. Anything not known to be ring-only draws in full.
 */
import type { InstanceId } from "@mc/engine";
import type { FocusTarget } from "./focus.js";
import type { BasicAction } from "./highlights.js";
import type { InputModeState } from "./input-mode.js";

/** What a draw reads of the input in use: two inputs with the same signature draw the same words and glyphs. */
export const inputSignature = ({ mode, pad }: Pick<InputModeState, "mode" | "pad">): string =>
  `${mode}|${pad?.family}|${pad?.steam}|${pad?.handheld}`;

/**
 * How a drawer reads the focused card: it names the cards it lays out differently when one of them is focused, which
 * marks them (`BoardFrame.focusBound`), and hears which is. A draw has no other way to the focus than this and
 * `greyedReader`.
 */
export const focusReader =
  (focused: InstanceId | null, bound: Set<InstanceId>) =>
  (ids: Iterable<InstanceId>): InstanceId | null => {
    let found: InstanceId | null = null;
    for (const id of ids) {
      bound.add(id);
      if (id === focused) found = id;
    }
    return found;
  };

/** The same for a greyed basic power (`BoardFrame.greyedWhy`), which says why while it is focused. */
export const greyedReader =
  (focused: FocusTarget | null, greyed: Set<BasicAction>) =>
  (action: BasicAction): boolean => {
    greyed.add(action);
    return focused?.kind === "basic" && focused.action === action;
  };

export interface FocusStep {
  readonly from: FocusTarget | null;
  readonly to: FocusTarget | null;
  /** The mode the table is in (`controller.selection.kind`). */
  readonly selection: string;
  /** Something is drawn about the focused card: a target prompt, a searched pick, an enlarged card. */
  readonly focusShown: boolean;
  /** The last draw read an input device, or glyph sizes, that have since changed. */
  readonly drawStale: boolean;
  /** Cards the last draw lays out differently when focused (`BoardFrame.focusBound`). */
  readonly bound: ReadonlySet<InstanceId>;
  /** Greyed basic powers that say why while focused (`BoardFrame.greyedWhy`). */
  readonly greyedWhy: ReadonlySet<BasicAction>;
  /** Cards the draw moves focus off, onto the card over them (`BoardFrame.stackedUnder`). */
  readonly covered: ReadonlyMap<InstanceId, unknown>;
  /** Whether the last draw gave `to` a place to ring. */
  readonly placed: boolean;
}

/** Stops the draw itself reads: Undo says why it is greyed, a question's buttons and the story line move focus. */
const DRAWN_FOCUS: ReadonlySet<FocusTarget["kind"]> = new Set(["undo", "prompt", "story", "storyGuide"]);

export function focusNeedsDraw(step: FocusStep): boolean {
  const { from, to } = step;
  if (step.selection !== "idle" && step.selection !== "paying") return true;
  if (step.focusShown || step.drawStale) return true;
  for (const target of [from, to]) {
    if (!target) continue;
    if (DRAWN_FOCUS.has(target.kind)) return true;
    if (target.kind === "basic" && step.greyedWhy.has(target.action)) return true;
    if (target.kind === "card" && step.bound.has(target.instanceId)) return true;
  }
  if (!to) return false;
  return !step.placed || (to.kind === "card" && step.covered.has(to.instanceId));
}
