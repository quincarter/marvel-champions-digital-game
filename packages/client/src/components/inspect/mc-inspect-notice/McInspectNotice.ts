import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { McInspectNoticeStyles } from "./mc-inspect-notice.styles.js";
import type { InspectNoticeInput } from "../shared/inspect.types.js";

/**
 * # Inspect notice
 * A callout box: a heading in capitals (a star on a Team-Up that is active, so the state is never colour alone), the
 * words, bold lines under them and, on the campaign notice, a link to the rule. Tones: `red` (Right now, a note why the
 * card cannot be chosen), `blue` (How this works), `caution` (Spent for good), `team` (an active Team-Up, filled) and
 * `team-quiet` (one still waiting on a partner). A tap on the link raises `mc-pressed` with `{ type: "rules", query }`.
 *
 * @element mc-inspect-notice
 * @prop notice - `InspectNoticeInput`.
 * @attr tone - Reflected from the notice.
 * @fires mc-pressed - The link's press (an `mc-chip`).
 */
export class McInspectNotice extends LitElement {
  static override styles = McInspectNoticeStyles;

  static override properties: PropertyDeclarations = {
    notice: { attribute: false },
    tone: { type: String, reflect: true },
  };

  declare notice: InspectNoticeInput | null;
  declare tone: string;

  constructor() {
    super();
    this.notice = null;
    this.tone = "red";
  }

  protected override willUpdate(): void {
    if (this.notice) this.tone = this.notice.tone;
  }

  override render() {
    const notice = this.notice;
    if (!notice) return nothing;
    return html`<div class="box">
      ${notice.heading ? html`<h4 class="heading">${notice.heading}</h4>` : nothing}
      <p class="text">${notice.text}</p>
      ${notice.lines.map((line) => html`<p class="line">${line}</p>`)}
      ${
        notice.link
          ? html`<mc-chip
              class="link"
              link
              data-stop="notice-link"
              .label=${`${notice.link.label} →`}
              .action=${{ type: "rules", query: notice.link.query }}
            ></mc-chip>`
          : nothing
      }
    </div>`;
  }
}
