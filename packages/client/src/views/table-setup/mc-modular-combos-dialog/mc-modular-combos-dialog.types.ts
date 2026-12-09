import type { ControlGlyph } from "@mc/ui";

/** The one event the saved-combinations dialog raises (composed, bubbling); it is in `GUARDED_EVENTS`. */
export const MODULAR_COMBOS_EVENT = "mc-modular-combos";

export type ModularCombosEventDetail =
  /** The name field's text as typed (Save). */
  | { readonly type: "input"; readonly text: string }
  /** Save (the button, or Enter in the field). */
  | { readonly type: "save" }
  /** Load this combination. */
  | { readonly type: "load"; readonly id: string }
  /** Delete this combination: the first press asks, the second (`confirm`) deletes, `keep` takes the question back. */
  | { readonly type: "delete"; readonly id: string }
  | { readonly type: "confirm"; readonly id: string }
  | { readonly type: "keep"; readonly id: string }
  /** Cancel / Close, or a tap on the scrim. */
  | { readonly type: "cancel" };

export function modularCombosEvent(detail: ModularCombosEventDetail): CustomEvent<ModularCombosEventDetail> {
  return new CustomEvent<ModularCombosEventDetail>(MODULAR_COMBOS_EVENT, { detail, bubbles: true, composed: true });
}

/** One saved combination in the Load list. */
export interface ModularComboRow {
  readonly id: string;
  readonly name: string;
  /** Its sets, "3 sets · Bomb Scare, Masters of Evil, …". */
  readonly meta: string;
  /** Delete was pressed once: the row asks before it deletes. */
  readonly confirming: boolean;
}

/** Everything the dialog shows, already translated. `save` names the sets chosen now; `load` lists the saved ones. */
export interface ModularCombosDialogModel {
  readonly mode: "save" | "load";
  readonly title: string;
  readonly body: string;
  /** Save: the name as the scene accepted it. */
  readonly value: string;
  readonly placeholder: string;
  readonly maxLength: number;
  /** Save: "Type a name to save it.", or null. */
  readonly problem: string | null;
  /** Load: the saved combinations, newest first. */
  readonly rows: readonly ModularComboRow[];
  /** Load: what the list says when there is nothing saved. */
  readonly empty: string;
  readonly saveLabel: string;
  readonly loadLabel: string;
  readonly deleteLabel: string;
  readonly confirmLabel: string;
  readonly keepLabel: string;
  readonly cancelLabel: string;
  /** The Cancel key or button glyph while a keyboard or pad is in use. */
  readonly cancelGlyph: ControlGlyph | null;
}

declare global {
  interface HTMLElementEventMap {
    "mc-modular-combos": CustomEvent<ModularCombosEventDetail>;
  }
}

declare global {
  interface FeatureEvents {
    [MODULAR_COMBOS_EVENT]: ModularCombosEventDetail;
  }
}
