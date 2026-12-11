import { ThemeStyles, type McInputDetail, type McTextSubmitDetail } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { accountEvent, type AccountEventDetail } from "../shared/account-events.types.js";
import type { AccountDeviceRowModel, AccountDevicesModel } from "../shared/account-models.types.js";
import { McAccountDevicesStyles } from "./mc-account-devices.styles.js";

/**
 * # Account devices
 * The signed-in section of the Account page: the account's devices (name, platform and last seen, "This device" on the
 * one the page runs on), a rename for each, a sign out for every other one, then "Sign out all other devices" and "Sign
 * out of this device". Presentational: the name being typed lives in the page's state and comes back in `model`. Stops:
 * `device:<id>:rename`, `device:<id>:sign-out`, `device:<id>:name`, `device:<id>:save`, `device:<id>:cancel`,
 * `sign-out-others`, `sign-out-this`, `delete-account` (a destructive button
 * below the rest). Children go in the default slot, between the sign-out buttons and the danger zone (the Account page
 * puts "Your profile" there).
 *
 * Needs `@mc/ui` defined (`mc-button`, `mc-text-field`).
 *
 * @element mc-account-devices
 * @prop model - `AccountDevicesModel`.
 * @fires mc-account - `AccountEventDetail`.
 */
export class McAccountDevices extends LitElement {
  static override styles = [ThemeStyles, McAccountDevicesStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: AccountDevicesModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #say(detail: AccountEventDetail): void {
    if (this.model?.busy) return;
    this.dispatchEvent(accountEvent(detail));
  }

  #button(
    stop: string,
    label: string,
    detail: AccountEventDetail,
    disabled = false,
    kind = "secondary",
    tone: "danger" | "" = "",
  ) {
    return html`<mc-button
      data-stop=${stop}
      class=${tone}
      kind=${kind}
      .label=${label}
      ?disabled=${disabled || (this.model?.busy ?? false)}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        this.#say(detail);
      }}
    ></mc-button>`;
  }

  #row(row: AccountDeviceRowModel): TemplateResult {
    const edit = row.renaming;
    const stop = `device:${row.id}`;
    return html`<li data-device=${row.id}>
      ${
        edit
          ? html`<mc-text-field
                data-stop=${`${stop}:name`}
                submits
                maxlength="60"
                .value=${edit.value}
                .placeholder=${edit.placeholder}
                @mc-input=${(event: CustomEvent<McInputDetail>) => {
                  event.stopPropagation();
                  this.#say({ type: "rename-input", value: event.detail.value });
                }}
                @mc-submit=${(event: CustomEvent<McTextSubmitDetail>) => {
                  event.stopPropagation();
                  this.#say({ type: "rename-save" });
                }}
              ></mc-text-field>
              <div class="actions">
                ${this.#button(`${stop}:save`, edit.save, { type: "rename-save" }, false, "primary")}
                ${this.#button(`${stop}:cancel`, edit.cancel, { type: "rename-cancel" })}
              </div>`
          : html`<div class="text">
                <div class="name">${row.name}</div>
                <div class="meta">${row.meta}</div>
              </div>
              ${row.current ? html`<span class="badge">${row.thisDevice}</span>` : nothing}
              <div class="actions">
                ${this.#button(`${stop}:rename`, row.rename, { type: "rename-start", id: row.id })}
                ${
                  row.current || !row.signOut
                    ? nothing
                    : this.#button(`${stop}:sign-out`, row.signOut, { type: "device-sign-out", id: row.id })
                }
              </div>`
      }
    </li>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h2>${m.heading}</h2>
      <ul>
        ${m.rows.map((row) => this.#row(row))}
      </ul>
      <div class="page-actions">
        ${this.#button("sign-out-others", m.signOutOthers.label, { type: "sign-out-others" }, m.signOutOthers.disabled)}
        ${this.#button("sign-out-this", m.signOutThis, { type: "sign-out-this" })}
      </div>
      <slot></slot>
      <div class="danger-zone">
        ${this.#button("delete-account", m.deleteAccount, { type: "delete-account" }, false, "secondary", "danger")}
      </div>`;
  }
}
