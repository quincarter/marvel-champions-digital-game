import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import "../../../components/campaign-between/mc-between-option/mc-between-option.js";
import "../../../components/campaign-between/mc-between-seats/mc-between-seats.js";
import "../../../components/campaign-between/mc-between-prompt/mc-between-prompt.js";
import "../../../components/campaign-between/mc-between-proposal/mc-between-proposal.js";
import "../../../components/campaign-between/mc-between-mine/mc-between-mine.js";
import { CAMPAIGN_BETWEEN_FEATURE } from "../../../components/campaign-between/campaign-between.feature.js";
import type {
  BetweenPageModel,
  CampaignBetweenEvent,
} from "../../../components/campaign-between/campaign-between.types.js";
import { McCampaignBetweenPageStyles } from "./mc-campaign-between-page.styles.js";

/**
 * # Between scenarios (page)
 * A guest's page in an online campaign room while the host runs the steps between scenarios, composed in the shared campaign
 * frame (`mc-campaign-page`: the ink bar with Back to the room and the step's name). It only composes: every seat's status, a
 * waiting line when it is the host's turn, the open questions with everyone's answers, the group proposals with Fine and Wait,
 * and my own hero's rewards, deck, switch and freeze. A request that the host turned down says so in a line under the bar. The
 * route sets `model` and listens for `mc-campaign-between`; every control is a `data-stop`.
 *
 * @element mc-campaign-between-page
 * @prop model - `BetweenPageModel`.
 * @attr phone - Set from the model: tighter gutters.
 * @attr wide - Set from the model: the questions beside the group proposals.
 * @attr busy - A request is on its way: the page takes no press until the host answers.
 * @fires mc-campaign-between - `CampaignBetweenEvent`.
 */
export class McCampaignBetweenPage extends LitElement {
  static override styles = [ThemeStyles, McCampaignBetweenPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
    wide: { type: Boolean, reflect: true },
    busy: { type: Boolean, reflect: true },
  };

  declare model: BetweenPageModel | null;
  declare phone: boolean;
  declare wide: boolean;
  declare busy: boolean;
  readonly #relay = new FeatureRelay<CampaignBetweenEvent>(this, CAMPAIGN_BETWEEN_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.phone = false;
    this.wide = false;
    this.busy = false;
  }

  /** The scroller the stick and the page keys move. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
    this.wide = this.model?.wide ?? false;
    this.busy = this.model?.busy ?? false;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const bar = m.bar;
    return html`<mc-campaign-page
      .art=${m.art ? { ...m.art, cover: { x: 0.5, y: 0.2 } } : null}
      .heading=${bar.title}
      .right=${bar.right}
      .backLabel=${bar.backLabel}
      .backName=${bar.backName}
      .backGlyph=${bar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${(event: Event) => {
        event.stopPropagation();
        this.#relay.say({ type: "back" });
      }}
    >
      ${
        m.status
          ? html`<mc-campaign-status
              kind=${m.status.busy ? "loading" : "error"}
              .message=${m.status.message}
            ></mc-campaign-status>`
          : html`<div class="body">
              ${m.note ? html`<p class="note" role="status">${m.note}</p>` : nothing}
              <mc-between-seats .heading=${m.seatsHeading} .seats=${m.seats}></mc-between-seats>
              ${m.waiting ? html`<p class="waiting" role="status">${m.waiting}</p>` : nothing}
              <div class="columns">
                <div class="col">
                  ${m.mine.map(
                    (panel) =>
                      html`<section class="section" data-seat=${panel.seat}>
                        <h2 class="label">
                          ${m.mine.length > 1 ? `${m.mineHeading}: ${panel.heroName}` : m.mineHeading}
                        </h2>
                        <mc-between-mine .model=${panel}></mc-between-mine>
                      </section>`,
                  )}
                  ${
                    m.prompts.length > 0
                      ? html`<section class="section">
                          <h2 class="label">${m.promptsHeading}</h2>
                          ${m.prompts.map((prompt) => html`<mc-between-prompt .model=${prompt}></mc-between-prompt>`)}
                        </section>`
                      : nothing
                  }
                </div>
                <div class="col">
                  ${
                    m.proposals.length > 0
                      ? html`<section class="section">
                          <h2 class="label">${m.proposalsHeading}</h2>
                          ${m.proposals.map((proposal) => html`<mc-between-proposal .model=${proposal}></mc-between-proposal>`)}
                        </section>`
                      : nothing
                  }
                </div>
              </div>
            </div>`
      }
    </mc-campaign-page>`;
  }
}
