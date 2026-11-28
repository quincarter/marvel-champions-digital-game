import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import type { ConflictRowModel } from "../name-conflict.types.js";
import { McConflictRowStyles } from "./mc-conflict-row.styles.js";

/**
 * # Conflict row
 * One clash in the "Cards that can't be played" list: the line saying which card and why, what has been answered so far in
 * words (never colour alone), and the two answers, Replace and Keep as a resource. A hero's own card that cannot be swapped
 * has no Replace: its one Keep button takes the whole row's width. The buttons are press controls: they hand their `action`
 * (a typed `mc-name-conflict` detail) up as `mc-pressed`, and the sheet's relay raises the screen's event.
 *
 * Needs `@mc/ui` defined (`mc-chip`). Focus stops: `replace:<n>`, `keep:<n>`.
 *
 * @element mc-conflict-row
 * @prop model - The row (`ConflictRowModel`).
 */
export class McConflictRow extends LitElement {
  static override styles = [ThemeStyles, McConflictRowStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: ConflictRowModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const row = this.model;
    if (!row) return nothing;
    return html`<p class="line">${row.line}</p>
      <p class="status" data-status=${row.status}>${row.statusText}</p>
      <div class="answers">
        ${
          row.canReplace
            ? html`<mc-chip
                class="replace"
                data-stop=${`replace:${row.index}`}
                ?selected=${false}
                .label=${row.replaceLabel}
                .action=${{ type: "replace", index: row.index }}
              ></mc-chip>`
            : nothing
        }
        <mc-chip
          class="keep"
          data-stop=${`keep:${row.index}`}
          ?selected=${row.status === "kept"}
          .label=${row.keepLabel}
          .action=${{ type: "keep", index: row.index }}
        ></mc-chip>
      </div>`;
  }
}
