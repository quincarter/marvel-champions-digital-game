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

  declare model: DifferencesModel | null;
  /** The player's own choice for this issue; null while they have made none. */
  declare open: boolean | null;
  #key: string | null = null;

  constructor() {
    super();
    this.model = null;
    this.open = null;
  }

  protected override willUpdate(): void {
    const key = this.model?.key ?? null;
    if (key === this.#key) return;
    this.#key = key;
    this.open = null;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.emitRendered();
  }

  readonly #toggle = (event: Event): void => {
    event.stopPropagation();
    this.open = !(this.open ?? this.model?.startOpen ?? false);
  };

  readonly #guide = (event: Event): void => {
    event.stopPropagation();
    this.emit({ type: "mission-guide", section: "differences" });
  };

  override render() {
    const m = this.model;
    if (!m || m.points.length === 0) return nothing;
    const open = this.open ?? m.startOpen;
    return html`<section aria-labelledby="heading">
      <h2 id="heading">${t("differences.title")}</h2>
      <ul class=${open ? "open" : "closed"}>
        ${m.points.map(
          (point) =>
            html`<li>
              <h3>${point.title}</h3>
              ${open ? html`<p>${point.text} <span class="page">${point.page}</span></p>` : nothing}
            </li>`,
        )}
      </ul>
      <div class="buttons">
        <mc-button
          class="more"
          data-stop="differences-more"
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
