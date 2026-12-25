import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { McPress } from "@mc/ui";
import { markTemplate } from "../../campaign/mc-campaign-mark/mark-template.js";
import { DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierEvent, DossierIssueRowModel } from "../dossier.types.js";
import { McDossierIssueRowStyles } from "./mc-dossier-issue-row.styles.js";

/**
 * # Dossier issue row
 * One issue on the Issues tab: the villain's picture (grey once the issue is behind you, a "?" while it is sealed), the kicker line
 * ("#1 · HAWKEYE", "#4 · SEALED" or "OPEN"), the title and, for a finished issue, its result. A finished issue is the only one that
 * can be pressed: it opens that issue's page. The rest are plain rows and are not focus stops.
 *
 * @element mc-dossier-issue-row
 * @prop model - `DossierIssueRowModel`.
 * @fires mc-pressed - `PressDetail` whose `action` is `{ type: "issue", nodeId }` (a finished issue only).
 */
export class McDossierIssueRow extends McPress {
  static override styles = [DossierTextStyles, McDossierIssueRowStyles];

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    model: { attribute: false },
    status: { type: String, reflect: true },
  };

  declare model: DossierIssueRowModel | null;
  declare status: string;

  constructor() {
    super();
    this.model = null;
    this.status = "";
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model")) return;
    const m = this.model;
    const finished = m?.status === "finished";
    this.status = m?.status ?? "";
    this.stop = finished ? m.stop : "";
    this.action = finished ? ({ type: "issue", nodeId: m.nodeId } satisfies DossierEvent) : null;
    this.disabled = !finished;
  }

  protected override semantics() {
    return { role: this.disabled ? "listitem" : "button" };
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="thumb">
        ${
          m.status === "sealed"
            ? html`<span class="display mark">?</span>`
            : html`<mc-card-art
                .picture=${m.picture}
                ground="ink"
                .frame=${0}
                class=${m.grey ? "grey" : ""}
              ></mc-card-art>`
        }
      </div>
      <div class="text">
        ${markTemplate(m.mark)}
        <span class="label kicker">${m.kicker}</span>
        <span class="display title">${m.title.toLocaleUpperCase()}</span>
        ${m.result ? html`<span class="body result">${m.result}</span>` : nothing}
      </div>`;
  }
}
