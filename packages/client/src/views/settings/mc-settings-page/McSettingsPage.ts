import { ThemeStyles, type McSearchField } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/pause/mc-pause-results/mc-pause-results.js";
import "../../../components/settings/mc-settings-sections/mc-settings-sections.js";
import type { McSettingsResolution } from "../../../components/settings/mc-settings-resolution/McSettingsResolution.js";
import type { McSettingsSections } from "../../../components/settings/mc-settings-sections/McSettingsSections.js";
import type { PauseEventDetail } from "../../../components/pause/shared/pause-events.types.js";
import {
  SETTINGS_EVENT,
  type SettingsEventDetail,
  type SettingsPageModel,
} from "../../../components/settings/settings.types.js";
import { SETTINGS_FEATURE } from "../../../components/settings/settings.feature.js";
import { McSettingsPageStyles } from "./mc-settings-page.styles.js";

/**
 * # Settings (page)
 * Settings as one element that composes sections and holds no state: the ink `mc-top-bar` (Back, the title and the search
 * toggle at its end), then the tab rail (with LB / RB over its end on a pad) or, while the search is open, the search field
 * in its place; under it one natively scrolling body: the tab's sections (`mc-settings-sections`) or, with something typed,
 * what the search found (`mc-pause-results`, the one list Pause's search draws). The scene mounts it, sets `model` and hears
 * `mc-settings`.
 *
 * Needs `@mc/ui` defined (`mc-top-bar`, `mc-tab-rail`, `mc-search-field`, `mc-search-toggle`, `mc-glyph-hint`).
 *
 * @element mc-settings-page
 * @prop model - `SettingsPageModel`.
 * @attr phone - Set from the model.
 * @fires mc-settings - Any section's `SettingsEventDetail`.
 * @fires mc-search - The search field's text (`McSearchDetail`), passed through.
 * @fires mc-search-focus - The caret went into or left the field, passed through.
 */
export class McSettingsPage extends LitElement {
  static override styles = [ThemeStyles, McSettingsPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: SettingsPageModel | null;
  declare phone: boolean;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
    new FeatureRelay<SettingsEventDetail>(this, SETTINGS_FEATURE);
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  /** The scrolling body (the stick moves it). */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector(".body");
  }

  /** The search field, for the scene's caret rules. */
  get searchField(): McSearchField | null {
    return this.renderRoot.querySelector<McSearchField>("mc-search-field");
  }

  /** Brings a row into view (a search result landing on it). */
  showRow(id: string): void {
    this.renderRoot
      .querySelector<McSettingsSections>("mc-settings-sections")
      ?.rowElement(id)
      ?.scrollIntoView({ block: "nearest" });
  }

  /** Brings the picked size into view in the open Resolution list. */
  showPickedResolution(): void {
    this.renderRoot
      .querySelector<McSettingsSections>("mc-settings-sections")
      ?.renderRoot.querySelector<McSettingsResolution>("mc-settings-resolution")
      ?.showPicked();
  }

  #say(detail: SettingsEventDetail): void {
    this.dispatchEvent(new CustomEvent<SettingsEventDetail>(SETTINGS_EVENT, { detail, bubbles: true, composed: true }));
  }

  /** The Pause results list says `result`; here it is the page's own event. */
  #results = (event: CustomEvent<PauseEventDetail>): void => {
    event.stopPropagation();
    if (event.detail.type === "result") this.#say({ type: "result", id: event.detail.id });
  };

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-overlay-panel .max=${640} .label=${m.bar.title}
      ><mc-top-bar
        class="bar"
        variant="close"
        back-stop="back"
        .heading=${m.bar.title}
        .backLabel=${m.bar.backLabel}
        .backGlyph=${m.bar.backGlyph}
        ?compact=${m.phone}
        @mc-press=${() => this.#say({ type: "back" })}
      >
        <span slot="end" class="end">
          ${m.bar.searchGlyph ? html`<mc-glyph-hint .glyph=${m.bar.searchGlyph}></mc-glyph-hint>` : nothing}
          <mc-search-toggle
            data-stop="search-toggle"
            .label=${m.bar.searchLabel}
            ?selected=${m.searchOpen}
            @mc-press=${(event: Event) => {
              event.stopPropagation();
              this.#say({ type: "search" });
            }}
          ></mc-search-toggle>
        </span>
      </mc-top-bar>
      <div class="column">
        <div class="tabs">
          ${
            m.searchOpen
              ? html`<mc-search-field
                  data-stop="search-field"
                  .value=${m.search.value}
                  .placeholder=${m.search.placeholder}
                  .clearLabel=${m.search.clearLabel}
                  .debounce=${120}
                ></mc-search-field>`
              : html`<mc-tab-rail
                    .tabs=${m.tabs}
                    .selected=${m.tab}
                    prefix="tab:"
                    @mc-activate=${(event: CustomEvent<{ id: string }>) => {
                      event.stopPropagation();
                      this.#say({ type: "tab", id: event.detail.id });
                    }}
                  ></mc-tab-rail>
                  ${m.tabGlyph ? html`<div class="hint"><mc-glyph-hint .glyph=${m.tabGlyph}></mc-glyph-hint></div>` : nothing}`
          }
        </div>
        <div class="body" data-key="settings-body">
          ${
            m.results
              ? html`<mc-pause-results .input=${m.results} @mc-pause=${this.#results}></mc-pause-results>`
              : html`<mc-settings-sections .sections=${m.sections}></mc-settings-sections>`
          }
        </div>
      </div></mc-overlay-panel
    >`;
  }
}
