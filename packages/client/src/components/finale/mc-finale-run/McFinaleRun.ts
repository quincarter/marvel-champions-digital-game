import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import type { FinaleRunAchievement } from "../../../view/finale-run-stats-model.js";
import type { FinaleRunModel } from "../finale.types.js";
import { McFinaleRunStyles } from "./mc-finale-run.styles.js";

/**
 * # Finale run panel
 * What the run took and earned (#1525): a title, a row of fact tiles (time to beat, time at the table, issues won and lost, rewards, Market
 * buys), the champion points the run added, the achievements it earned and the ones closest to unlocking (with a progress bar), or one note
 * line in place of the achievements. A bottom fade (`more`) shows while there is more to scroll to. It renders and decides nothing: no events and no focus stops. Taller than its room, it scrolls inside
 * itself.
 *
 * @element mc-finale-run
 * @prop model - `FinaleRunModel`.
 * @attr more - Set while content is hidden below: the fade.
 */
export class McFinaleRun extends LitElement {
  static override styles = [ThemeStyles, McFinaleRunStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    more: { type: Boolean, reflect: true },
  };

  declare model: FinaleRunModel | null;
  /** Set while there is more below the fold: the bottom fade shows. */
  declare more: boolean;
  readonly #resize = new ResizeObserver(() => this.measure());

  constructor() {
    super();
    this.model = null;
    this.more = false;
    this.addEventListener("scroll", () => this.measure(), { passive: true });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#resize.observe(this);
  }

  override disconnectedCallback(): void {
    this.#resize.disconnect();
    super.disconnectedCallback();
  }

  /** Sets `more` when content overflows and the end is not yet in view (1px slack for fractional sizes). */
  measure(): void {
    this.more = this.scrollHeight - this.clientHeight > 1 && this.scrollTop + this.clientHeight < this.scrollHeight - 1;
  }

  protected override updated(): void {
    this.measure();
  }

  #items(
    group: { readonly label: string; readonly items: readonly FinaleRunAchievement[] },
    kind: "earned" | "nearest",
  ) {
    if (group.items.length === 0) return nothing;
    return html`<section class=${kind}>
      <h3>${group.label.toLocaleUpperCase()}</h3>
      <ul>
        ${repeat(
          group.items,
          (item) => item.key,
          (item) =>
            html`<li>
              <span class="name">${item.name}</span>
              <span class="count">${item.value}</span>
              <span class="description">${item.description}</span>
              ${
                kind === "nearest"
                  ? html`<progress
                      max="100"
                      .value=${Math.round(Math.min(1, Math.max(0, item.fraction)) * 100)}
                    ></progress>`
                  : nothing
              }
            </li>`,
        )}
      </ul>
    </section>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h2>${m.title.toLocaleUpperCase()}</h2>
      <ul class="facts">
        ${repeat(
          m.facts,
          (fact) => fact.label,
          (fact) =>
            html`<li>
              <span class="label">${fact.label.toLocaleUpperCase()}</span>
              <span class="value">${fact.value}</span>
            </li>`,
        )}
      </ul>
      ${
        m.points
          ? html`<p class="points">
              <span class="label">${m.points.label.toLocaleUpperCase()}</span>
              <span class="value">${m.points.value}</span>
            </p>`
          : nothing
      }
      ${m.note ? html`<p class="note">${m.note}</p>` : m.earned ? this.#items(m.earned, "earned") : nothing}
      ${m.nearest ? this.#items(m.nearest, "nearest") : nothing}`;
  }
}
