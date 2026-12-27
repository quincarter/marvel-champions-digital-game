import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import type { McSearchBar, McSearchDetail, McSearchField } from "@mc/ui";
import { t } from "../../../i18n/translate.js";
import "../mc-seats-buttons/mc-seats-buttons.js";
import "../mc-seats-chips/mc-seats-chips.js";
import type { McSeatsChips } from "../mc-seats-chips/McSeatsChips.js";
import { SeatsElement } from "../SeatsElement.js";
import type { SeatsFiltersModel } from "../seats.types.js";
import { McSeatsFiltersStyles } from "./mc-seats-filters.styles.js";

/** The lesson link's stop (the key the aspect tip's link has always had). */
export const TIP_LINK_STOP = "aspect-tip-link";

/**
 * # Seats filters
 * The filters row of Take your seats, over the hero roster, drawn with one `mc-search-bar` (`@mc/ui`): the search field, the quick-filter chips, and the buttons
 * (Random, the hero art switch, Use preconstructed). On a narrow screen the field hides behind a magnifier toggle and the
 * chips behind a Filters button; the model says which are shown, and its words arrive translated. While an aspect chip's
 * tip is open it is drawn over everything (`mc-tip-plate`) and a tap anywhere else shuts it without pressing what is
 * beneath. This element holds no state: every press is an event and the scene answers with a new `model`.
 *
 * Focus stops: `hero-search-toggle`, `filters-toggle`, `hero-search`, `hero-chip:<id>`, `hero-chip-info:<aspect>`,
 * `hero-random`, `hero-art`, `preconstructed`, and the open tip's link `aspect-tip-link`.
 *
 * @element mc-seats-filters
 * @prop model - The row (`SeatsFiltersModel`).
 * @fires mc-seats - `search`, `toggle`, `chip`, `chip-info`, `tip-link` or `action` (`seats.types.ts`).
 * @fires mc-search-focus - Bubbles from the search field: whether the caret is in it (the route stands aside while it is).
 */
export class McSeatsFilters extends SeatsElement {
  static override styles = [McSeatsFiltersStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    anchor: { state: true },
  };

  declare model: SeatsFiltersModel | null;
  /** The open tip's "i" segment, found once its chip has drawn. */
  declare anchor: HTMLElement | null;
  /** Counts the anchor lookups: an answer from an older one is dropped. */
  #anchorGeneration = 0;

  constructor() {
    super();
    this.model = null;
    this.anchor = null;
  }

  /** The search field, for its caret and what is typed in it: the one the shared search bar draws. */
  get searchField(): McSearchField | null {
    return this.renderRoot.querySelector<McSearchBar>("mc-search-bar")?.field ?? null;
  }

  protected override updated(changed?: PropertyValues): void {
    super.updated();
    if (!changed || changed.has("model")) void this.#findAnchor();
  }

  /** The tip points at its chip's "i", which draws after this element does: wait for it, and drop an answer gone stale. */
  async #findAnchor(): Promise<void> {
    const generation = ++this.#anchorGeneration;
    const id = this.model?.tipChipId ?? null;
    const chips = this.renderRoot.querySelector<McSeatsChips>("mc-seats-chips");
    const found = id && chips ? await chips.infoElementOf(id) : null;
    // Only the newest lookup, for the same chips element, on a still-attached row, may publish; and never a part that
    // has since left the page (a same-id chip drawn anew, or the chips section replaced, leaves the old one detached).
    if (
      generation !== this.#anchorGeneration ||
      !this.isConnected ||
      this.renderRoot.querySelector("mc-seats-chips") !== chips ||
      (found !== null && !found.isConnected)
    )
      return;
    if ((this.model?.tipChipId ?? null) === id && found !== this.anchor) this.anchor = found;
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    const { searchToggle, filtersButton, search, tip } = model;
    return html`<mc-search-bar
        wrap
        ?hide-search=${!search.visible}
        value=${search.text}
        placeholder=${search.placeholder}
        clear-label=${t("deckPicker.searchClear")}
        search-stop="hero-search"
        escape-clears
        @mc-search=${(event: CustomEvent<McSearchDetail>) => {
          event.stopPropagation();
          this.emit({ type: "search", text: event.detail.value });
        }}
      >
        ${
          searchToggle
            ? html`<mc-search-toggle
                slot="start"
                data-stop="hero-search-toggle"
                .label=${searchToggle.label}
                ?selected=${searchToggle.open}
                @mc-press=${(event: Event) => {
                  event.stopPropagation();
                  this.emit({ type: "toggle", what: "search" });
                }}
              ></mc-search-toggle>`
            : nothing
        }
        ${
          filtersButton
            ? html`<mc-button
                slot="start"
                class="filters"
                kind="secondary"
                data-stop="filters-toggle"
                .label=${filtersButton.label}
                ?selected=${filtersButton.open}
                @mc-press=${(event: Event) => {
                  event.stopPropagation();
                  this.emit({ type: "toggle", what: "filters" });
                }}
              ></mc-button>`
            : nothing
        }
        <mc-seats-buttons .buttons=${model.buttons}></mc-seats-buttons>
        <mc-seats-chips slot="below" .chips=${model.chips} ?rail=${model.rail}></mc-seats-chips>
      </mc-search-bar>
      ${
        tip
          ? html`<mc-tip-plate
              .anchor=${this.anchor}
              .heading=${tip.title}
              .tagline=${tip.tagline}
              .body=${tip.tipLine}
              .linkLabel=${tip.linkLabel}
              .linkReason=${tip.linkReason ?? ""}
              .linkAvailable=${tip.linkAvailable}
              .linkStop=${TIP_LINK_STOP}
              @mc-tip-link=${(event: Event) => {
                event.stopPropagation();
                this.emit({ type: "tip-link" });
              }}
              @mc-tip-close=${(event: Event) => {
                event.stopPropagation();
                if (model.tipChipId) this.emit({ type: "chip-info", id: model.tipChipId });
              }}
            ></mc-tip-plate>`
          : nothing
      }`;
  }
}
