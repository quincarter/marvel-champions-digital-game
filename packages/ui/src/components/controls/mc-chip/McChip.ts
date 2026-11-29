import { html, type PropertyDeclarations } from "lit";
import type { PressSemantics } from "../../../shared/press/press-semantics.js";
import { McSelectable } from "../../../shared/press/McSelectable.js";
import { McChipStyles } from "./mc-chip.styles.js";

/**
 * # Chip
 * A chip or segment: ink fill with paper words when chosen, paper with ink words otherwise (the state is the fill and
 * the words, never colour alone); dimmed and inert when it cannot be pressed (a stepper at its end). A tap raises
 * `mc-pressed` with its `action`. `link` draws it as words only ("Cards ▸").
 *
 * @element mc-chip
 * @attr label - Its words, already translated.
 * @attr selected - Chosen.
 * @attr link - Words only, no box.
 * @attr disabled - Dimmed; a press does nothing.
 * @attr data-stop - Its focus stop's key.
 * @cssprop --chip-fill - The box fill; --chip-color the words; --chip-line the border (a red Deal chip, an ink Reroll); --chip-pad the side padding; --chip-on-fill and --chip-on-color the chosen state (ink and paper); --chip-font, --chip-weight and --chip-tracking the lettering (Bangers, 2px by default: a small bold label sets the body font and a tighter tracking).
 * @prop action - What a tap raises.
 * @fires mc-pressed - `PressDetail`.
 */
export class McChip extends McSelectable {
  static override styles = [McChipStyles];

  static override properties: PropertyDeclarations = {
    ...McSelectable.properties,
    link: { type: Boolean, reflect: true },
  };

  declare link: boolean;

  constructor() {
    super();
    this.link = false;
  }

  /** A link chip is words that go somewhere, not a toggle: no pressed state. */
  protected override semantics(): PressSemantics {
    return this.link ? { role: "button" } : super.semantics();
  }

  override render() {
    return html`<div class="box">${this.label}</div>`;
  }
}
