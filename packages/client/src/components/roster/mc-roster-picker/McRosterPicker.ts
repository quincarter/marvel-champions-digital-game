import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles, type McSearchDetail } from "@mc/ui";
import { FeatureElement } from "../../../dom/feature-element.js";
import "../mc-roster-pick-row/mc-roster-pick-row.js";
import type { McRosterPickRow } from "../mc-roster-pick-row/McRosterPickRow.js";
import { ROSTER_FEATURE } from "../roster.feature.js";
import type { RosterEvent, RosterPickerModel } from "../roster.types.js";
import { McRosterPickerStyles } from "./mc-roster-picker.styles.js";

/**
 * # Roster seat picker
 * A dialog over the whole roster. The scrim takes every press, so nothing under the picker answers while it is open; only a tap on it
 * closes, never the lift of a drag through the list (issue #257: a part is pressed by a tap that began and ended on it). The panel has
 * the seat's title, a close button, the remove button (a seat with a hero), the search field and one native scroller of deck rows,
 * keyed by deck so a redraw keeps each row's place. The whole route is the picker's stops while it is open (`pick-close`,
 * `pick-remove`, `pick-search`, then the rows).
 *
 * @element mc-roster-picker
 * @prop model - `RosterPickerModel`.
 * @fires mc-roster - `close-picker`, `remove-seat`, `search`, and the rows' `pick` and `inspect`.
 */
export class McRosterPicker extends FeatureElement<RosterEvent> {
  static override styles = [ThemeStyles, McRosterPickerStyles];

  protected override readonly feature = ROSTER_FEATURE;
  protected override readonly pressRelay = {
    also: {
      "mc-search": (event: Event): RosterEvent => ({
        type: "search",
        value: (event as CustomEvent<McSearchDetail>).detail.value,
      }),
    },
  };

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: RosterPickerModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The panel's box, for the specs' debug hook and the focus ring. */
  get panel(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".panel");
  }

  /** Puts the real focus inside the dialog (its close button), as it opens. */
  focusFirst(): void {
    this.renderRoot.querySelector<HTMLElement>("[data-stop='pick-close']")?.focus();
  }

  /** The row of a deck, for the specs' debug hook. */
  rowOf(deckId: string): HTMLElement | null {
    return (
      [...this.renderRoot.querySelectorAll<McRosterPickRow>("mc-roster-pick-row")].find(
        (row) => row.model?.deckId === deckId,
      ) ?? null
    );
  }

  /** The list's own scroller, for the page keys. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".list");
  }

  /** The search field, for the scene's text-field escape and its caret. */
  get field(): (HTMLElement & { readonly focused?: boolean; blurInput?: () => void; focusInput?: () => void }) | null {
    return this.renderRoot.querySelector("mc-search-field");
  }

  protected override act(action: string): void {
    if (action === "scrim") this.emit({ type: "close-picker" });
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="scrim" data-action="scrim"></div>
      <section class="panel" role="dialog" aria-modal="true" aria-label=${m.title}>
        <header class="top">
          <h2>${m.title.toLocaleUpperCase()}</h2>
          <mc-button
            class="close"
            kind="secondary"
            data-stop="pick-close"
            .label=${"✕"}
            .accessibleLabel=${m.closeLabel}
            @mc-press=${(event: Event) => {
              event.stopPropagation();
              this.emit({ type: "close-picker" });
            }}
          ></mc-button>
        </header>
        ${
          m.remove
            ? html`<mc-button
                class="remove"
                kind="secondary"
                display
                data-stop="pick-remove"
                .label=${m.remove.toLocaleUpperCase()}
                @mc-press=${(event: Event) => {
                  event.stopPropagation();
                  this.emit({ type: "remove-seat" });
                }}
              ></mc-button>`
            : nothing
        }
        ${
          m.search
            ? html`<mc-search-field
                class="search"
                data-stop="pick-search"
                .value=${m.search.value}
                .placeholder=${m.search.placeholder}
                .clearLabel=${m.search.clearLabel}
                .maxLength=${80}
                .debounce=${140}
                escape-clears
              ></mc-search-field>`
            : nothing
        }
        ${
          m.decks
            ? html`<div class="decks" role=${m.decks.status === "failed" ? "alert" : "status"}>
                <p>${m.decks.message}</p>
                ${
                  m.decks.status === "failed"
                    ? html`<mc-button
                        kind="secondary"
                        data-stop="pick-retry"
                        .label=${m.decks.retryLabel.toLocaleUpperCase()}
                        @mc-press=${(event: Event) => {
                          event.stopPropagation();
                          this.emit({ type: "retry-decks" });
                        }}
                      ></mc-button>`
                    : nothing
                }
              </div>`
            : nothing
        }
        ${m.note ? html`<p class="note">${m.note}</p>` : nothing}
        <div class="list">
          ${repeat(
            m.entries,
            (entry, index) => (entry.kind === "row" ? entry.deckId : `heading-${index}`),
            (entry) =>
              entry.kind === "row"
                ? html`<mc-roster-pick-row .model=${entry}></mc-roster-pick-row>`
                : html`<mc-section-header level="caption" label=${entry.text}></mc-section-header>`,
          )}
        </div>
      </section>`;
  }
}
