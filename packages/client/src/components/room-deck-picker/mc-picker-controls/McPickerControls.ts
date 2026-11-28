import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import {
  ROOM_PICKER_EVENT,
  type PickerControlsModel,
  type PickerViewMode,
  type RoomPickerEvent,
} from "../room-deck-picker.types.js";
import { McPickerControlsStyles } from "./mc-picker-controls.styles.js";

/**
 * # Picker controls
 * The rows above the room deck picker's list: the search field with the Grid / List toggle; under them Build a deck and
 * Import from MarvelCDB side by side, always there (a player with no deck needs them most); and, while Import is open,
 * the link field with its own Import button. Every control is a tap (`mc-chip`), so a swipe's lift presses nothing.
 * The two fields raise their own `mc-search` / `mc-submit` (the region keeps a covered field at the text the picker took),
 * and show the text the picker has taken, never a live draft.
 *
 * Needs `@mc/ui` defined (`mc-chip`, `mc-search-field`). Focus stops: `search`, `view:grid`, `view:list`, `build`,
 * `import`, `import-field`, `import-go`.
 *
 * @element mc-picker-controls
 * @prop model - The controls (`PickerControlsModel`).
 * @fires mc-room-picker - `view`, `build`, `import-toggle`, `import-go`.
 */
export class McPickerControls extends LitElement {
  static override styles = [ThemeStyles, McPickerControlsStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: PickerControlsModel | null;

  constructor() {
    super();
    this.model = null;
    new FeatureRelay<RoomPickerEvent>(this, ROOM_PICKER_EVENT);
  }

  #view(m: PickerControlsModel, mode: PickerViewMode, label: string) {
    return html`<mc-chip
      class="toggle"
      data-stop=${`view:${mode}`}
      .label=${label}
      ?selected=${m.view === mode}
      .action=${{ type: "view", mode }}
    ></mc-chip>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="row">
        <mc-search-field
          class="field"
          data-stop="search"
          .value=${m.search}
          .placeholder=${m.searchPlaceholder}
          .clearLabel=${m.clearLabel}
          .maxLength=${80}
          .debounce=${140}
          escape-clears
        ></mc-search-field>
        ${this.#view(m, "grid", m.gridLabel)} ${this.#view(m, "list", m.listLabel)}
      </div>
      <div class="row makers">
        <mc-chip data-stop="build" .label=${m.buildLabel} .action=${{ type: "build" }}></mc-chip>
        <mc-chip
          data-stop="import"
          .label=${m.importLabel}
          ?selected=${m.importOpen}
          .action=${{ type: "import-toggle" }}
        ></mc-chip>
      </div>
      ${
        m.importOpen
          ? html`<div class="row">
              <mc-search-field
                class="field"
                data-stop="import-field"
                .value=${m.importText}
                .placeholder=${m.importPlaceholder}
                .clearLabel=${m.clearLabel}
                .maxLength=${200}
                .debounce=${0}
                keep-focus
                escape-clears
              ></mc-search-field>
              <mc-chip
                class="go"
                data-stop="import-go"
                .label=${m.importGoLabel}
                ?disabled=${m.importBusy}
                .action=${{ type: "import-go" }}
              ></mc-chip>
            </div>`
          : nothing
      }`;
  }
}
