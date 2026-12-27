import { html, nothing, type PropertyDeclarations } from "lit";
import type { PressSemantics } from "../../../shared/press/press-semantics.js";
import { McPress } from "../../../shared/press/McPress.js";
import { McSwitchRowStyles } from "./mc-switch-row.styles.js";

/**
 * # Switch row
 * A settings row on an ink ground: a title over a line of detail, and at the right a switch that says its state in words
 * (ON, OFF, or a word such as Open; "—" when unavailable), never in colour alone. The whole row is the control: a tap on it
 * raises `action`. An unavailable row stays in place, dimmed, and its detail says why.
 *
 * @element mc-switch-row
 * @attr title-text - The row's title, already translated.
 * @attr detail - The line under it.
 * @attr state - The switch's word.
 * @attr on - The switch is on.
 * @attr unavailable - The row cannot be used now: dimmed, a tap does nothing.
 * @attr readonly - A state to read, not to press (a guest's view of a host's setting): full strength, a tap does nothing.
 * @attr onpaper - For a paper ground: ink words and an ink frame in place of paper ones.
 * @attr page - A row of a paper page (Settings): larger words in their own case, a hairline under it, ink when on and
 *   white when off.
 * @prop action - What a tap raises.
 * @fires mc-pressed - `PressDetail`.
 */
export class McSwitchRow extends McPress {
  static override styles = McSwitchRowStyles;

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    titleText: { type: String, attribute: "title-text" },
    detail: { type: String },
    state: { type: String },
    on: { type: Boolean, reflect: true },
    unavailable: { type: Boolean, reflect: true },
    readonly: { type: Boolean, reflect: true },
    onpaper: { type: Boolean, reflect: true },
    page: { type: Boolean, reflect: true },
  };

  declare titleText: string;
  declare detail: string;
  declare state: string;
  declare on: boolean;
  declare unavailable: boolean;
  declare readonly: boolean;
  declare onpaper: boolean;
  declare page: boolean;

  constructor() {
    super();
    this.titleText = "";
    this.detail = "";
    this.state = "";
    this.on = false;
    this.unavailable = false;
    this.readonly = false;
    this.onpaper = false;
    this.page = false;
  }

  protected override tapAction(): unknown {
    return this.unavailable || this.readonly ? null : this.action;
  }

  /** A switch: its state is `on`; unavailable is disabled, a guest's read-only view is readonly. */
  protected override semantics(): PressSemantics {
    return { role: "switch", checked: this.on, disabled: this.unavailable, readonly: this.readonly };
  }

  override render() {
    return html`<div class="row">
      <div class="text">
        <span class="title">${this.titleText}</span>
        ${this.detail ? html`<span class="detail">${this.detail}</span>` : nothing}
      </div>
      <span class="switch">${this.state}</span>
    </div>`;
  }
}
