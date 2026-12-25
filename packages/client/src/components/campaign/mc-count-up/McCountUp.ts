import { html, LitElement, type PropertyDeclarations } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { McCountUpStyles } from "./mc-count-up.styles.js";

/** The number the drawn count runs through. A property animates only when its type is registered with the document. */
const COUNT = "--mc-count-now";
let registered = false;

function registerCount(): void {
  if (registered) return;
  registered = true;
  try {
    globalThis.CSS?.registerProperty?.({ name: COUNT, syntax: "<integer>", inherits: true, initialValue: "0" });
  } catch {
    // Registered already (a hot reload): the count still runs.
  }
}

/**
 * # Count-up number
 * A number that counts up from nothing while the page around it arrives (#1680), then stands. The number itself is always
 * the text, so a reader, a search or a copy gets the final value at any moment; the count is drawn over it.
 *
 * @element mc-count-up
 * @attr value - The number it ends on (a whole number).
 * @attr sign - What stands before it ("+"); empty for none.
 */
export class McCountUp extends LitElement {
  static override styles = [McCountUpStyles];

  static override properties: PropertyDeclarations = {
    value: { type: Number },
    sign: { type: String },
  };

  declare value: number;
  declare sign: string;

  constructor() {
    super();
    registerCount();
    this.value = 0;
    this.sign = "";
  }

  override render() {
    return html`${this.sign}<span class="count" style=${styleMap({ "--mc-count-to": String(Math.trunc(this.value)) })}
        ><span class="real">${this.value}</span></span
      >`;
  }
}
