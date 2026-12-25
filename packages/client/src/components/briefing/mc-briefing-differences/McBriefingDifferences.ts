import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { ThemeStyles } from "@mc/ui";
import { t } from "../../../i18n/translate.js";
import { BriefingElement } from "../shared/BriefingElement.js";
import { McBriefingDifferencesStyles } from "./mc-briefing-differences.styles.js";
import type { DifferencesModel } from "./mc-briefing-differences.types.js";

/**
 * # Briefing: what's different in this mission
 * What this scenario does that a normal game does not (#1681), near the top of the Briefing: a headline for each point,
 * with its words and rulebook page once open. Focus stops `differences-more` (open or close, its own state) and
 * `differences-guide` (the same points in the Mission guide).
 *
 * @element mc-briefing-differences
 * @prop model - `DifferencesModel`.
 * @fires mc-briefing - `{ type: "mission-guide", section: "differences" }`.
 * @fires mc-briefing-rendered - After each draw, so the focus stops are read again.
 */
export class McBriefingDifferences extends BriefingElement {
  static override styles = [ThemeStyles, McBriefingDifferencesStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    open: { state: true },
  };

  /**
   * Open or closed per issue, fixed the first time the player sees it: nothing but their own press changes it after that,
   * not an answered question, a resize or a second visit to the Briefing.
   */
  static readonly seen = new Map<string, boolean>();

  declare model: DifferencesModel | null;
  declare open: boolean;

  constructor() {
    super();
    this.model = null;
    this.open = false;
  }

  protected override willUpdate(): void {
    const m = this.model;
    if (!m || m.points.length === 0) return;
    const open = McBriefingDifferences.seen.get(m.key) ?? m.startOpen;
    McBriefingDifferences.seen.set(m.key, open);
    this.open = open;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.emitRendered();
  }

  readonly #toggle = (event: Event): void => {
    event.stopPropagation();
    if (!this.model) return;
    McBriefingDifferences.seen.set(this.model.key, !this.open);
    this.open = !this.open;
  };

  readonly #guide = (event: Event): void => {
    event.stopPropagation();
    this.emit({ type: "mission-guide", section: "differences" });
  };

  override render() {
    const m = this.model;
    if (!m || m.points.length === 0) return nothing;
    const open = this.open;
    return html`<section aria-labelledby="heading">
      <h2 id="heading">${t("differences.title")}</h2>
      <ul class=${open ? "open" : "closed"}>
        ${m.points.map(
          (point) =>
            html`<li>
              <h3>${point.title}</h3>
              ${open ? html`<p>${point.text}${point.page ? html` <span class="page">${point.page}</span>` : nothing}</p>` : nothing}
              ${
                open && point.items.length > 0
                  ? html`<ul class="items">
                      ${point.items.map((item) => html`<li>${item}</li>`)}
                    </ul>`
                  : nothing
              }
            </li>`,
        )}
      </ul>
      <div class="buttons">
        <mc-button
          class="more"
          data-stop="differences-more"
          .expanded=${open}
          .label=${t(open ? "differences.less" : "differences.more")}
          @mc-press=${this.#toggle}
        ></mc-button>
        ${
          m.guide
            ? html`<mc-button
                class="guide"
                data-stop="differences-guide"
                .label=${t("differences.guide")}
                @mc-press=${this.#guide}
              ></mc-button>`
            : nothing
        }
      </div>
    </section>`;
  }
}
