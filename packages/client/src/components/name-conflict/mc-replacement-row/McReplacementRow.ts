import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles, watchCard } from "@mc/ui";
import type { ReplacementModel } from "../name-conflict.types.js";
import { McReplacementRowStyles } from "./mc-replacement-row.styles.js";

/**
 * # Replacement row
 * One legal replacement card in the picker: the card's picture, its name, its type line (with Team-Up and Recommended),
 * its cost and its aspect, as an `mc-media-row` inside an `mc-press-card`. A tap chooses it (a tap on the chosen one
 * confirms it, as A does on a pad), a hold or the route's Inspect looks at the card, and a mouse over the picture opens the
 * card popover (`watchCard`). The chosen row has a heavy border and a tick on its name, never colour alone; on a pad it also
 * says "Start Replace" (`mc-glyph-hint`), so the forward button is found without walking down the list.
 *
 * Needs `@mc/ui` defined (`mc-press-card`, `mc-media-row`, `mc-glyph-hint`). Focus stop: `pick:<card id>`.
 *
 * @element mc-replacement-row
 * @prop model - The candidate (`ReplacementModel`).
 */
export class McReplacementRow extends LitElement {
  static override styles = [ThemeStyles, McReplacementRowStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: ReplacementModel | null;
  #unwatch: (() => void) | null = null;

  constructor() {
    super();
    this.model = null;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#unwatch?.();
    this.#unwatch = null;
  }

  protected override updated(): void {
    if (this.#unwatch) return;
    const media = this.renderRoot.querySelector<HTMLElement & { updateComplete: Promise<boolean> }>("mc-media-row");
    // The picture is the media row's own, which draws after this element does; the hover is on it alone, not the row.
    void media?.updateComplete.then(() => {
      const art = media.shadowRoot?.querySelector<HTMLElement>(".art");
      if (art && !this.#unwatch) {
        this.#unwatch = watchCard(art, () => {
          const cardId = this.model?.cardId;
          return cardId ? { cardId, face: { kind: "front" } } : null;
        });
      }
    });
  }

  override render() {
    const row = this.model;
    if (!row) return nothing;
    const start = row.start;
    return html`<mc-press-card
      data-stop=${`pick:${row.cardId}`}
      ?selected=${row.selected}
      .action=${row.selected ? { type: "confirm" } : { type: "select", cardId: row.cardId }}
      .holdAction=${{ type: "inspect", cardId: row.cardId }}
    >
      <div class="content">
        <mc-media-row
          .heading=${row.name}
          .meta=${row.meta}
          .foot=${row.cost}
          .badge=${row.badge}
          .src=${row.src ?? ""}
          .retry=${row.retry ?? ""}
          fit="contain"
        ></mc-media-row>
        ${
          start
            ? html`<span class="start" style=${`padding-left:${(start.glyph?.width ?? 0) + (start.glyph ? 12 : 4)}px`}>
                ${start.glyph ? html`<mc-glyph-hint .glyph=${start.glyph}></mc-glyph-hint>` : nothing}
                <span class="word">${start.label}</span>
              </span>`
            : nothing
        }
      </div>
    </mc-press-card>`;
  }
}
