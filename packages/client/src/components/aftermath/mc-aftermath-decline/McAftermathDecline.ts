import { html, nothing, type PropertyDeclarations } from "lit";
import { McPress } from "@mc/ui";
import { AftermathTextStyles } from "../shared/aftermath.styles.js";
import type { AftermathEvent } from "../aftermath.types.js";
import { McAftermathDeclineStyles } from "./mc-aftermath-decline.styles.js";

/**
 * # Aftermath keep-none row
 * The dashed row under an optional choice: "Keep none" (the card's own wording). It is chosen when this hero declined, and says so
 * to assistive technology (`aria-pressed`) as well as by a brighter label.
 *
 * @element mc-aftermath-decline
 * @attr label - The words, already translated.
 * @attr seat - The seat it speaks for.
 * @attr chosen - This hero declined.
 * @fires mc-pressed - `PressDetail` whose `action` is `{ type: "decline", seat }`.
 */
export class McAftermathDecline extends McPress {
  static override styles = [AftermathTextStyles, McAftermathDeclineStyles];

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    label: { type: String },
    seat: { type: Number },
    chosen: { type: Boolean, reflect: true },
  };

  declare label: string;
  declare seat: number;
  declare chosen: boolean;

  constructor() {
    super();
    this.label = "";
    this.seat = 0;
    this.chosen = false;
  }

  protected override semantics() {
    return { role: "button", pressed: this.chosen };
  }

  protected override tapAction(): unknown {
    return { type: "decline", seat: this.seat } satisfies AftermathEvent;
  }

  override render() {
    return this.label ? html`<span class="label words">${this.label}</span>` : nothing;
  }
}
