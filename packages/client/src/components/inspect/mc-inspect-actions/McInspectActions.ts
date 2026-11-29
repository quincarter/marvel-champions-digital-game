import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { sayInspect } from "../shared/inspect-events.types.js";
import type { InspectActionsInput } from "../shared/inspect.types.js";
import { McInspectActionsStyles } from "./mc-inspect-actions.styles.js";

/**
 * # Inspect actions
 * The buttons that act on the card: Play it and Use as resource, a choice's Select and Cancel, one button per usable
 * ability, or (when the card cannot be chosen) the note saying why. Each button is a focus stop by its id (`play`, `pay`,
 * `choose`, `cancel`, `ability:<n>`) and says `{ type: "action", id }`. A disabled button stays in place, dimmed, with its
 * reason as its tooltip ("dim, don't hide").
 *
 * @element mc-inspect-actions
 * @prop input - `InspectActionsInput`.
 * @attr compact - Phone sheet: shorter buttons, Play wider than Pay with.
 * @fires mc-inspect-page - `{ type: "action", id }`.
 */
export class McInspectActions extends LitElement {
  static override styles = McInspectActionsStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
    compact: { type: Boolean, reflect: true },
  };

  declare input: InspectActionsInput | null;
  declare compact: boolean;

  constructor() {
    super();
    this.input = null;
    this.compact = false;
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    if (input.note) return html`<p class="note" role="note">${input.note}</p>`;
    return html`<div class="buttons" ?data-stack=${input.stack}>
      ${repeat(
        input.buttons,
        (button) => button.id,
        (button) =>
          html`<mc-button
            class="button"
            data-id=${button.id}
            data-stop=${button.id}
            kind=${button.kind}
            ?display=${button.big}
            ?disabled=${button.disabled !== undefined}
            .reason=${button.disabled ?? ""}
            .label=${button.value ? `${button.label} ${button.value}` : button.label}
            @mc-press=${() => sayInspect(this, { type: "action", id: button.id })}
          ></mc-button>`,
      )}
    </div>`;
  }
}
