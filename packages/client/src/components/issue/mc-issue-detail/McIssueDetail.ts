import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import type { IssueDetailModel } from "../issue.types.js";
import { McIssueDetailStyles } from "./mc-issue-detail.styles.js";

/**
 * # Issue detail
 * The right panel of an issue: its kicker ("#3 · VILLAIN"), its title in Bangers, the ATTEMPTS list (each with its words and a KEPT or
 * REWIND tag) and the WROTE TO THE LOG list, which scrolls inside its own box. A write's marker is a square (green for a grant, red for a
 * removal, yellow for a flag, blue for a number) with the kind in hidden words beside it, so the colour is never the only signal.
 *
 * @element mc-issue-detail
 * @prop model - `IssueDetailModel`.
 */
export class McIssueDetail extends LitElement {
  static override styles = [ThemeStyles, McIssueDetailStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: IssueDetailModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The writes list's scroller, for the stick and the page keys. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".writes");
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<p class="kicker">${m.kicker}</p>
      <h2 class="title">${m.title}</h2>
      <mc-section-header label=${m.attemptsHeading} size="20"></mc-section-header>
      ${
        m.attempts.length > 0
          ? html`<ul class="box attempts">
              ${repeat(
                m.attempts,
                (attempt) => attempt.key,
                (attempt) =>
                  html`<li>
                    <span class="index">${attempt.index}</span>
                    <span class="text">
                      <span class="headline">${attempt.headline}</span>
                      <span class="detail">${attempt.detail}</span>
                    </span>
                    <span class="tag" ?data-kept=${attempt.kept}>${attempt.tag}</span>
                  </li>`,
              )}
            </ul>`
          : nothing
      }
      <mc-section-header label=${m.writesHeading} size="20"></mc-section-header>
      ${
        m.writes.length > 0
          ? html`<ul class="box writes" tabindex="0">
              ${repeat(
                m.writes,
                (write) => write.key,
                (write) =>
                  html`<li>
                    <span class="mark ${write.kind}"></span>
                    <span class="sr">${write.kindLabel}</span>
                    <span class="text">
                      <span class="headline">${write.headline}</span>
                      <span class="detail">${write.detail}</span>
                    </span>
                    <span class="cite">${write.citation}</span>
                  </li>`,
              )}
            </ul>`
          : nothing
      }`;
  }
}
