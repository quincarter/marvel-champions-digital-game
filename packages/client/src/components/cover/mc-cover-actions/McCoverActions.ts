import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../campaign/mc-campaign-pips/mc-campaign-pips.js";
import { COVER_FEATURE } from "../cover.feature.js";
import type { CoverActionsModel, CoverButtonModel, CoverEvent } from "../cover.types.js";
import { CampaignTextStyles } from "../../campaign/shared/campaign-text.styles.js";
import { McCoverActionsStyles } from "./mc-cover-actions.styles.js";

/**
 * # Cover actions
 * From the top: the pips, with the roster at the left and "ISSUE 3 OF 5" at the right (a run only); the one big red button
 * (Sign the roster, Read issue #3, Read the finale, Campaign lost), with the villain and the issue's title under it; Dossier
 * beside The Market (a box with a Market) or Issues; and Expert campaign, which says in words whether it is ready. Every button is
 * a focus stop (`cta`, `dossier`, `market` / `issues`, `expert`); one that cannot be pressed stays in place, dimmed, and
 * presses nothing.
 *
 * @element mc-cover-actions
 * @prop model - `CoverActionsModel`.
 * @fires mc-cover - `CoverEvent`.
 */
export class McCoverActions extends LitElement {
  static override styles = [ThemeStyles, CampaignTextStyles, McCoverActionsStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: CoverActionsModel | null;
  readonly #relay = new FeatureRelay<CoverEvent>(this, COVER_FEATURE);

  constructor() {
    super();
    this.model = null;
  }

  #press(type: CoverEvent["type"], button: CoverButtonModel) {
    return (event: Event): void => {
      event.stopPropagation();
      if (button.enabled) this.#relay.say({ type });
    };
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const { progress, cta, second, expert } = m;
    return html`${
        progress
          ? html`<div class="progress">
              <mc-campaign-pips .pips=${progress.pips} .label=${progress.pipsLabel} .height=${8}></mc-campaign-pips>
              <div class="line">
                <span class="roster body">${progress.roster}</span>
                ${progress.issue ? html`<span class="issue label">${progress.issue.toLocaleUpperCase()}</span>` : nothing}
              </div>
            </div>`
          : nothing
      }
      <mc-hint-button
        class="cta"
        kind="primary"
        display
        row
        data-stop="cta"
        .label=${cta.label.toLocaleUpperCase()}
        .subtitle=${cta.subtitle ?? ""}
        ?chevron=${cta.enabled}
        ?disabled=${!cta.enabled}
        .glyph=${cta.enabled ? cta.glyph : null}
        @mc-press=${this.#press("cta", cta)}
      ></mc-hint-button>
      ${
        second
          ? html`<div class="pair">
              <mc-button
                kind="onInk"
                display
                row
                subtitle-label
                data-stop="dossier"
                .label=${second.dossier.label.toLocaleUpperCase()}
                .subtitle=${(second.dossier.subtitle ?? "").toLocaleUpperCase()}
                ?disabled=${!second.dossier.enabled}
                @mc-press=${this.#press("dossier", second.dossier)}
              ></mc-button>
              <mc-button
                kind="onInk"
                display
                row
                subtitle-label
                data-stop=${second.other.stop}
                .label=${second.other.label.toLocaleUpperCase()}
                .subtitle=${(second.other.subtitle ?? "").toLocaleUpperCase()}
                ?disabled=${!second.other.enabled}
                @mc-press=${this.#press(second.other.stop, second.other)}
              ></mc-button>
            </div>`
          : nothing
      }
      <mc-button
        class="expert"
        kind="secondary"
        display
        row
        data-stop="expert"
        .label=${expert.label.toLocaleUpperCase()}
        .subtitle=${expert.subtitle ?? ""}
        ?chevron=${expert.chevron}
        ?disabled=${!expert.enabled}
        @mc-press=${this.#press("expert", expert)}
      ></mc-button>`;
  }
}
