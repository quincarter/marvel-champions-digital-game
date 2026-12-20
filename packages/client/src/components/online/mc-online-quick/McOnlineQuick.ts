import { ThemeStyles, type McSearchDetail } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { ONLINE_FEATURE } from "../shared/online-events.feature.js";
import type { OnlineEventDetail } from "../shared/online-events.types.js";
import { McOnlineQuickStyles } from "./mc-online-quick.styles.js";
import type { OnlineQuickGroup, OnlineQuickModel } from "./mc-online-quick.types.js";

/**
 * # Online quick match
 * "Quick match" (#1599): a line saying what it does and a button (stop `quick`) that opens the form: a scenario search with
 * its matches as chips, a difficulty and a mode (each "Any" or one value) and "Find a seat" (stop `quick-go`). While a seat
 * is being looked for the form gives way to "Looking for a seat..." and Cancel (stop `quick-cancel`). Every press goes out as
 * the chip's own `action`; the element keeps no state.
 *
 * Needs `@mc/ui` defined (`mc-chip`, `mc-search-bar`).
 *
 * @element mc-online-quick
 * @prop model - `OnlineQuickModel`.
 * @fires mc-online - `quick-open`, `quick-query`, `quick-pick`, `quick-go` or `quick-cancel`.
 */
export class McOnlineQuick extends LitElement {
  static override styles = [ThemeStyles, McOnlineQuickStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: OnlineQuickModel | null;

  constructor() {
    super();
    this.model = null;
    new FeatureRelay<OnlineEventDetail>(this, ONLINE_FEATURE, {
      also: {
        "mc-search": (event) => ({ type: "quick-query", text: (event as CustomEvent<McSearchDetail>).detail.value }),
      },
    });
  }

  #group(group: OnlineQuickGroup) {
    return html`<div class="group" data-group=${group.id}>
      <span class="group-label">${group.label}</span>
      ${
        group.id === "scenario"
          ? html`<mc-search-bar
              class="search"
              value=${this.model?.form?.query ?? ""}
              placeholder=${this.model?.form?.placeholder ?? ""}
              search-stop="quick-search"
              wrap
            ></mc-search-bar>`
          : nothing
      }
      <div class="group-chips">
        ${group.chips.map(
          (chip) =>
            html`<mc-chip
              .stop=${chip.key}
              .label=${chip.label}
              .action=${chip.action}
              ?selected=${chip.selected}
            ></mc-chip>`,
        )}
      </div>
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    if (m.looking)
      return html`<div class="looking">
        <p role="status">${m.looking.label}</p>
        <mc-chip .stop=${"quick-cancel"} .label=${m.looking.cancel} .action=${m.looking.action}></mc-chip>
      </div>`;
    return html`<p>${m.detail}</p>
      <mc-chip
        .stop=${"quick"}
        .label=${m.toggle.label}
        .action=${m.toggle.action}
        ?selected=${m.toggle.open}
        ?disabled=${m.disabled}
      ></mc-chip>
      ${
        m.form
          ? html`<div class="form">
              ${m.form.groups.map((group) => this.#group(group))}
              <span class="summary">${m.form.summary}</span>
              <mc-chip
                class="primary"
                .stop=${"quick-go"}
                .label=${m.form.go.label}
                .action=${m.form.go.action}
                ?disabled=${m.disabled}
              ></mc-chip>
            </div>`
          : nothing
      }`;
  }
}
