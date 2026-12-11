import { ThemeStyles, type McSearchBar, type McSearchField } from "@mc/ui";
import { html, type PropertyDeclarations } from "lit";
import { PastGamesElement } from "../shared/PastGamesElement.js";
import { McPastGamesSearchStyles } from "./mc-past-games-search.styles.js";
import type { McPastGamesSearchProps, PastGamesSearchModel } from "./mc-past-games-search.types.js";

const EMPTY: PastGamesSearchModel = {
  value: "",
  placeholder: "",
  clearLabel: "",
  exportLabel: "",
  exportDisabled: true,
  removeLabel: "",
  removeDisabled: true,
};

/**
 * # Past games search
 * The export and "Remove games..." (#1159) buttons and the search box under the tabs: "Export for MC Tracker (CSV)" (the games the list shows now) and a
 * real field that finds a game by hero, villain, deck, a card played or the year (fuzzy and accent-free: the matching is
 * the client's, `view/deck-search.ts`). Side by side where there is room (the element's own width, a container query),
 * else one under the other. Stops: `export-tracker`, `remove-open` and `search`.
 *
 * The field's own `mc-search` and `mc-search-focus` events pass through: they are guarded already, and the scene hands it
 * back the text it accepted as `value`, never the field's draft.
 *
 * Needs `@mc/ui` defined (`mc-button`, `mc-search-field`).
 *
 * @element mc-past-games-search
 * @prop model - The words and state (`PastGamesSearchModel`).
 * @fires mc-past-games - `{ type: "export-tracker" }`, `{ type: "remove-open" }`.
 * @fires mc-search - The field's, with the text.
 * @fires mc-search-focus - The caret went into or left the field.
 */
export class McPastGamesSearch extends PastGamesElement implements McPastGamesSearchProps {
  static override styles = [ThemeStyles, McPastGamesSearchStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: PastGamesSearchModel;

  constructor() {
    super();
    this.model = EMPTY;
  }

  /** The search field (the shared bar's), for the scene's caret rules (Escape, a pad's B). */
  get field(): McSearchField | null {
    return this.renderRoot.querySelector<McSearchBar>("mc-search-bar")?.field ?? null;
  }

  override render() {
    const m = this.model;
    return html`<mc-search-bar
      wrap
      escape-clears
      search-stop="search"
      .value=${m.value}
      .placeholder=${m.placeholder}
      .focusPlaceholder=${m.focusPlaceholder ?? ""}
      .clearLabel=${m.clearLabel}
    >
      <div slot="start" class="buttons">
        <mc-button
          kind="secondary"
          plain
          data-stop="export-tracker"
          data-key="export-tracker"
          ?disabled=${m.exportDisabled}
          .label=${m.exportLabel}
          @mc-press=${(event: Event) => {
            event.stopPropagation();
            this.emit({ type: "export-tracker" });
          }}
        ></mc-button>
        <mc-button
          kind="secondary"
          plain
          data-stop="remove-open"
          data-key="remove-open"
          ?disabled=${m.removeDisabled}
          .label=${m.removeLabel}
          @mc-press=${(event: Event) => {
            event.stopPropagation();
            this.emit({ type: "remove-open" });
          }}
        ></mc-button>
      </div>
    </mc-search-bar>`;
  }
}
