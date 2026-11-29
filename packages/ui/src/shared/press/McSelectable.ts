import type { PropertyDeclarations } from "lit";
import { McPress } from "./McPress.js";
import type { PressSemantics } from "./press-semantics.js";

/**
 * The one selectable-control primitive: a pressable control with a `label` and a `selected` state, reported to assistive
 * technology as a toggle button (`aria-pressed`) from one place, so no variant invents its own selected semantics. The
 * visual variants (a chip, a segment cell, a segment tile with a line of detail) are subclasses that only draw it:
 * `McChip` (a box or words), `McSegmentCell` (a cell, or a tile with `detail`). The visual state still reflects
 * `selected` for the stylesheet, but the state the screen reads is the one `semantics()` publishes.
 */
export abstract class McSelectable extends McPress {
  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    label: { type: String },
    selected: { type: Boolean, reflect: true },
  };

  /** Its words, already translated. */
  declare label: string;
  /** Chosen (a segment's current value, a filter that is on). */
  declare selected: boolean;

  constructor() {
    super();
    this.label = "";
    this.selected = false;
  }

  protected override semantics(): PressSemantics {
    return { role: "button", pressed: this.selected };
  }
}
