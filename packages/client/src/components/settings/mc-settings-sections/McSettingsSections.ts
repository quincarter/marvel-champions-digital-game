import type { McSegmentOption } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../mc-settings-layouts/mc-settings-layouts.js";
import "../mc-settings-media/mc-settings-media.js";
import "../mc-settings-offer/mc-settings-offer.js";
import "../mc-settings-resolution/mc-settings-resolution.js";
import { switchRow } from "../../../dom/switch-row.js";
import type { McSettingsResolution } from "../mc-settings-resolution/McSettingsResolution.js";
import { type SettingsEventDetail, type SettingsRowInput, type SettingsSectionInput } from "../settings.types.js";
import { SETTINGS_FEATURE } from "../settings.feature.js";
import { McSettingsSectionsStyles } from "./mc-settings-sections.styles.js";

const press = (key: string): SettingsEventDetail => ({ type: "press", key });

/**
 * # Settings sections
 * A tab's rows, section by section, from the generic row elements: a heading (`mc-section-heading`) when the tab has more
 * than one section, then each row: a switch or door is `mc-switch-row` (stop `row:<id>`), a choice is `mc-segments` with a
 * heading and a detail (cells `row:<id>:<value>`; tiles carry a second line each), the Resolution row is
 * `mc-settings-resolution`, a choice with a download to offer has `mc-settings-offer` under it, the table layout is
 * `mc-settings-layouts` (tiles `row:<id>:<layoutId>`). The page scrolls them natively. An unavailable switch is dimmed in
 * place and its detail says why.
 *
 * @element mc-settings-sections
 * @prop sections - `SettingsSectionInput[]`.
 * @fires mc-settings - `{ type: "press", key }`.
 */
export class McSettingsSections extends LitElement {
  static override styles = [McSettingsSectionsStyles];

  static override properties: PropertyDeclarations = {
    sections: { attribute: false },
  };

  declare sections: readonly SettingsSectionInput[];

  constructor() {
    super();
    this.sections = [];
    new FeatureRelay<SettingsEventDetail>(this, SETTINGS_FEATURE);
  }

  /** The element drawn for a row, to bring it into view. */
  rowElement(id: string): HTMLElement | null {
    return this.renderRoot.querySelector(`[data-row="${CSS.escape(id)}"]`);
  }

  /** Brings the picked size into view in the open Resolution list (the page asks here, never inside the section's markup). */
  showPickedResolution(): void {
    this.renderRoot.querySelector<McSettingsResolution>("mc-settings-resolution")?.showPicked();
  }

  #row(row: SettingsRowInput) {
    if (row.kind === "switch") {
      return switchRow({
        rowId: row.id,
        stop: `row:${row.id}`,
        title: row.title,
        detail: row.detail,
        state: row.state,
        on: row.on,
        mode: row.unavailable ? "unavailable" : "editable",
        action: press(row.id),
        page: true,
      });
    }
    if (row.kind === "choice") {
      const options: McSegmentOption[] = row.options.map((option) => ({
        stop: `row:${row.id}:${option.value}`,
        label: option.label,
        ...(option.detail !== undefined ? { detail: option.detail } : {}),
        selected: option.value === row.selected,
        action: press(`${row.id}:${option.value}`),
      }));
      const segments = html`<mc-segments
        page
        data-row=${row.id}
        ?data-offer=${row.offer !== undefined}
        look=${row.tiles ? "tile" : "cell"}
        .heading=${row.title}
        .detail=${row.detail}
        .options=${options}
      ></mc-segments>`;
      const offer = row.offer
        ? html`<mc-settings-offer .rowId=${row.id} .offer=${row.offer}></mc-settings-offer>`
        : nothing;
      return html`${segments}${offer}`;
    }
    if (row.kind === "layouts") {
      return html`<mc-settings-layouts data-row=${row.id} .input=${row}></mc-settings-layouts>`;
    }
    if (row.kind === "media") return html`<mc-settings-media data-row="media" .input=${row.media}></mc-settings-media>`;
    return html`<mc-settings-resolution data-row="resolution" .input=${row.resolution}></mc-settings-resolution>`;
  }

  override render() {
    return html`${repeat(
      this.sections,
      (section) => section.id,
      (section) =>
        html`<section data-section=${section.id}>
          ${section.title ? html`<mc-section-heading .label=${section.title}></mc-section-heading>` : nothing}
          ${repeat(
            section.rows,
            (row) => ("id" in row ? row.id : row.kind),
            (row) => this.#row(row),
          )}
        </section>`,
    )}`;
  }
}
