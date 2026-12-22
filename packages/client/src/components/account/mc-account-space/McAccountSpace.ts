import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { AccountSpaceModel } from "../shared/account-methods.types.js";
import { McAccountSpaceStyles } from "./mc-account-space.styles.js";

/**
 * # Account: cloud space used
 * How much of the account's cloud space the saves take: the words, a bar (decoration: the words say the same) and,
 * near the limit, what to do about it.
 *
 * @element mc-account-space
 * @prop model - `AccountSpaceModel`.
 * @attr full - Set from the model while there is a warning.
 * @csspart bar - The bar's track.
 */
export class McAccountSpace extends LitElement {
  static override styles = [ThemeStyles, McAccountSpaceStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    full: { type: Boolean, reflect: true },
  };

  declare model: AccountSpaceModel | null;
  declare full: boolean;

  constructor() {
    super();
    this.model = null;
    this.full = false;
  }

  protected override willUpdate(): void {
    this.full = this.model?.warning != null;
    this.style.setProperty("--used", `${Math.round((this.model?.fraction ?? 0) * 100)}%`);
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h2>${m.heading}</h2>
      <div class="bar" part="bar" aria-hidden="true">
        <div class="used"></div>
      </div>
      <p>${m.text}</p>
      ${m.warning ? html`<p class="warning" role="status">${m.warning}</p>` : nothing}`;
  }
}
