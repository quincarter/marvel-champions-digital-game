import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import "../../../components/dossier/mc-dossier-heroes/mc-dossier-heroes.js";
import "../../../components/dossier/mc-dossier-issues/mc-dossier-issues.js";
import "../../../components/dossier/mc-dossier-log/mc-dossier-log.js";
import "../../../components/dossier/mc-dossier-overview/mc-dossier-overview.js";
import { DOSSIER_FEATURE } from "../../../components/dossier/dossier.feature.js";
import type { McDossierHeroes } from "../../../components/dossier/mc-dossier-heroes/McDossierHeroes.js";
import type { DossierEvent } from "../../../components/dossier/dossier.types.js";
import { DossierResponsive } from "../responsive.styles.js";
import { McDossierPageStyles } from "./mc-dossier-page.styles.js";
import type { DossierPageModel } from "./mc-dossier-page.types.js";

/**
 * # Campaign Dossier (page)
 * The whole screen as one element that only composes: the box art faded across the page, the ink top bar, the OVERVIEW / LOG /
 * HEROES / ISSUES tab rail, the chosen tab's body and, on the Heroes tab, the ink action bar with the one "EDIT ... DECK" button. The
 * scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-dossier` (a `DossierEvent`); every control is a `data-stop`
 * the focus route walks.
 *
 * @element mc-dossier-page
 * @prop model - `DossierPageModel`.
 * @attr phone - Set from the model: tighter gutters and one column.
 * @fires mc-dossier - `DossierEvent`, from any part.
 */
export class McDossierPage extends LitElement {
  static override styles = [ThemeStyles, DossierResponsive, McDossierPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: DossierPageModel | null;
  declare phone: boolean;
  readonly #relay = new FeatureRelay<DossierEvent>(this, DOSSIER_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  /** The scroller the stick and the page keys move: the body, or the Heroes tab's own column. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  /** The scroller that holds `control` (the Heroes tab's columns scroll on their own), else the page's one. */
  scrollerFor(control: Element | null): HTMLElement | null {
    const heroes = this.renderRoot.querySelector<McDossierHeroes>("mc-dossier-heroes");
    return scrollerHolding(control, [...(heroes?.scrollers ?? []), ...(this.scroller ? [this.scroller] : [])]);
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  #body(m: DossierPageModel) {
    const body = m.body;
    if (!body) {
      return html`<mc-campaign-status
        kind=${m.retry ? "error" : "loading"}
        .message=${m.status ?? ""}
        .retryLabel=${m.retry ?? ""}
        @mc-campaign-retry=${(event: Event) => {
          event.stopPropagation();
          this.#relay.say({ type: "retry" });
        }}
      ></mc-campaign-status>`;
    }
    switch (body.tab) {
      case "overview":
        return html`<mc-dossier-overview ?phone=${m.phone} .model=${body.overview}></mc-dossier-overview>`;
      case "log":
        return html`<mc-dossier-log ?phone=${m.phone} .model=${body.log}></mc-dossier-log>`;
      case "heroes":
        return html`<mc-dossier-heroes ?stacked=${m.stacked} .model=${body.heroes}></mc-dossier-heroes>`;
      case "issues":
        return html`<mc-dossier-issues .model=${body.issues}></mc-dossier-issues>`;
    }
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const bar = m.topBar;
    return html`<mc-campaign-page
      .art=${m.art}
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
        m.body
          ? html`<mc-tab-rail
              .tabs=${m.tabs}
              .selected=${m.tab}
              @mc-activate=${(event: CustomEvent<{ id: string }>) => {
                event.stopPropagation();
                this.#relay.say({ type: "tab", tab: event.detail.id });
              }}
            ></mc-tab-rail>`
          : nothing
      }
      ${
        m.copy
          ? html`<div class="copy">
              <mc-stamp tone="ink" label=${m.copy.chip}></mc-stamp>
              <span class="note">${m.copy.note}</span>
              ${m.copy.notice ? html`<span class="notice" role="alert">${m.copy.notice}</span>` : nothing}
            </div>`
          : nothing
      }
      <div class="body" data-tab=${m.body?.tab ?? ""}>${this.#body(m)}</div>
      ${
        m.continueOnline
          ? html`<div slot="actions" class="bar">
              <mc-hint-button
                class="edit"
                kind="primary"
                display
                data-stop="continue-online"
                .label=${m.continueOnline.label.toLocaleUpperCase()}
                .glyph=${m.continueOnline.glyph}
                @mc-press=${(event: Event) => {
                  event.stopPropagation();
                  this.#relay.say({ type: "continue-online" });
                }}
              ></mc-hint-button>
            </div>`
          : m.edit
            ? html`<div slot="actions" class="bar">
                <mc-hint-button
                  class="edit"
                  kind="primary"
                  display
                  data-stop="edit-deck"
                  .label=${m.edit.label.toLocaleUpperCase()}
                  .glyph=${m.edit.glyph}
                  @mc-press=${(event: Event) => {
                    event.stopPropagation();
                    this.#relay.say({ type: "edit-deck" });
                  }}
                ></mc-hint-button>
                ${
                  m.switchHero
                    ? html`<mc-hint-button
                        class="edit"
                        data-stop="switch-hero"
                        .label=${m.switchHero.label.toLocaleUpperCase()}
                        .glyph=${m.switchHero.glyph}
                        @mc-press=${(event: Event) => {
                          event.stopPropagation();
                          this.#relay.say({ type: "switch-hero" });
                        }}
                      ></mc-hint-button>`
                    : nothing
                }
              </div>`
            : nothing
      }
    </mc-campaign-page>`;
  }
}

if (!customElements.get("mc-dossier-page")) {
  customElements.define("mc-dossier-page", McDossierPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-page": McDossierPage;
  }
}
