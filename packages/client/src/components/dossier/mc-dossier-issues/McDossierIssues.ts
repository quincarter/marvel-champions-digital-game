import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import "../mc-dossier-issue-row/mc-dossier-issue-row.js";
import { DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierIssueRowModel } from "../dossier.types.js";
import { McDossierIssuesStyles } from "./mc-dossier-issues.styles.js";

/**
 * # Dossier issues
 * The Issues tab: one row per issue of the box in print order, finished ones pressable.
 *
 * @element mc-dossier-issues
 * @prop model - `DossierIssueRowModel[]`.
 */
export class McDossierIssues extends LitElement {
  static override styles = [DossierTextStyles, McDossierIssuesStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: readonly DossierIssueRowModel[] | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const rows = this.model;
    if (!rows) return nothing;
    return html`${repeat(
      rows,
      (row) => row.nodeId,
      (row) => html`<mc-dossier-issue-row .model=${row}></mc-dossier-issue-row>`,
    )}`;
  }
}
