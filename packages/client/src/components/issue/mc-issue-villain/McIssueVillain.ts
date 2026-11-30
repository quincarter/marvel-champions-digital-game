import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import type { IssueVillainModel } from "../issue.types.js";
import { McIssueVillainStyles } from "./mc-issue-villain.styles.js";

/**
 * # Issue villain
 * The issue's villain in colour on ink, with a WON or LOST stamp at the corner (the word carries the meaning, the fill only the look)
 * and, under the picture, the issue's recap in the yellow caption box.
 *
 * @element mc-issue-villain
 * @prop model - `IssueVillainModel`.
 */
export class McIssueVillain extends LitElement {
  static override styles = [ThemeStyles, McIssueVillainStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: IssueVillainModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="art">
        ${
          m.picture
            ? html`<mc-picture-tile
                .picture=${{ ...m.picture, cover: { x: 0.5, y: 0.12, centered: true } }}
                .frame=${0}
                ground="ink"
              ></mc-picture-tile>`
            : nothing
        }
        <mc-stamp class="stamp" tone=${m.won ? "heal" : "red"} label=${m.stamp}></mc-stamp>
      </div>
      ${m.recap ? html`<p class="recap">${m.recap.toLocaleUpperCase()}</p>` : nothing}`;
  }
}
