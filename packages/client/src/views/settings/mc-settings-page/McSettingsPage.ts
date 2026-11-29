import { ThemeStyles, type McSearchField } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/search-results/mc-search-results/mc-search-results.js";
import "../../../components/settings-shell/mc-settings-shell/mc-settings-shell.js";
import type { McSettingsShell } from "../../../components/settings-shell/mc-settings-shell/McSettingsShell.js";
import "../../../components/settings/mc-settings-sections/mc-settings-sections.js";
import type { McSettingsSections } from "../../../components/settings/mc-settings-sections/McSettingsSections.js";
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
 * what the search found (`mc-search-results`, the neutral list Pause's search draws too). The scene mounts it, sets `model` and hears
 * `mc-settings`.
 *
 * It composes `mc-settings-shell`, the frame Settings, Controls, Save data and Unlocks share.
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
    return this.#shell?.scroller ?? null;
  }

  get #shell(): McSettingsShell | null {
    return this.renderRoot.querySelector<McSettingsShell>("mc-settings-shell");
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
    this.renderRoot.querySelector<McSettingsSections>("mc-settings-sections")?.showPickedResolution();
  }

  #say(detail: SettingsEventDetail): void {
    this.dispatchEvent(new CustomEvent<SettingsEventDetail>(SETTINGS_EVENT, { detail, bubbles: true, composed: true }));
  }

  #back = (event: Event): void => {
    event.stopPropagation();
    this.#say({ type: "back" });
  };

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-settings-shell
      .heading=${m.bar.title}
      .backLabel=${m.bar.backLabel}
      .backGlyph=${m.bar.backGlyph}
      ?compact=${m.phone}
      body-key="settings-body"
      @mc-shell-back=${this.#back}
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
      <div slot="tabs" class="tabs">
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
                  @mc-activate=${(event: CustomEvent<{ id?: unknown }>) => {
                    const id = event.detail?.id;
                    // Only a tab this page drew: a foreign activation (a nested control's) is left alone.
                    if (typeof id !== "string" || !m.tabs.some((tab) => tab.id === id)) return;
                    event.stopPropagation();
                    this.#say({ type: "tab", id });
                  }}
                ></mc-tab-rail>
                ${m.tabGlyph ? html`<div class="hint"><mc-glyph-hint .glyph=${m.tabGlyph}></mc-glyph-hint></div>` : nothing}`
        }
      </div>
      ${
        m.results
          ? html`<mc-search-results .input=${m.results}></mc-search-results>`
          : html`<mc-settings-sections .sections=${m.sections}></mc-settings-sections>`
      }
    </mc-settings-shell>`;
  }
}
