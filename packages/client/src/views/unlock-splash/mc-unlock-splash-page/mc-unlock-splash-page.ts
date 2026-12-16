import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import "../../../components/unlock-splash/mc-unlock-actions/mc-unlock-actions.js";
import "../../../components/unlock-splash/mc-unlock-badge/mc-unlock-badge.js";
import "../../../components/unlock-splash/mc-unlock-box/mc-unlock-box.js";
import "../../../components/unlock-splash/mc-unlock-hero/mc-unlock-hero.js";
import "../../../components/unlock-splash/mc-unlock-scenario/mc-unlock-scenario.js";
import "../../../components/unlock-splash/mc-unlock-shelf/mc-unlock-shelf.js";
import { UNLOCK_SPLASH_FEATURE } from "../../../components/unlock-splash/unlock-splash.feature.js";
import {
  UNLOCK_STAGE,
  type UnlockSplashEvent,
  type UnlockSplashPageModel,
} from "../../../components/unlock-splash/unlock-splash.types.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { McUnlockSplashPageStyles } from "./mc-unlock-splash-page.styles.js";

/**
 * # Unlock splash (page)
 * What a campaign win opened, on the yellow ground with the ink dot grid, as one element that only composes: the title, the next box
 * (`mc-unlock-box`: its seal breaks and it opens), the heroes (`mc-unlock-shelf` of `mc-unlock-hero`, the box's own cast in colour and the
 * wave's other heroes as locked silhouettes with their hint), the scenarios (`mc-unlock-shelf` of `mc-unlock-scenario`), the rewards
 * (`mc-unlock-badge`: Expert campaign, champion points) and the foot (`mc-unlock-actions`). The scene sets `stage` through the model as
 * the reveal advances; any click while it plays says `skip`. The body scrolls where the parts do not fit; the foot never does.
 *
 * @element mc-unlock-splash-page
 * @prop model - `UnlockSplashPageModel`.
 * @attr phone - Set from the model.
 * @fires mc-unlock-splash - `UnlockSplashEvent`.
 */
export class McUnlockSplashPage extends LitElement {
  static override styles = [ThemeStyles, McUnlockSplashPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: UnlockSplashPageModel | null;
  declare phone: boolean;
  readonly #relay = new FeatureRelay<UnlockSplashEvent>(this, UNLOCK_SPLASH_FEATURE);
  #shownStage = -1;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  /** The scroller the stick and the page keys move. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  protected override updated(): void {
    const m = this.model;
    if (!m) return;
    // A stage that shows a new part scrolls it into view, where the parts do not all fit on one screen.
    const before = this.#shownStage;
    this.#shownStage = m.stage;
    if (before < 0 || m.stage === before || m.stage >= UNLOCK_STAGE.done) return;
    const part =
      m.stage === UNLOCK_STAGE.heroes
        ? ".heroes"
        : m.stage === UNLOCK_STAGE.scenarios
          ? ".scenarios"
          : m.stage === UNLOCK_STAGE.rewards
            ? ".rewards"
            : "";
    if (!part) return;
    this.renderRoot
      .querySelector<HTMLElement>(part)
      ?.scrollIntoView?.({ block: "nearest", behavior: m.reduced ? "auto" : "smooth" });
  }

  /** Any press during the reveal skips to the end; a click on a control is that control's own. */
  readonly #onClick = (): void => {
    const m = this.model;
    if (m && m.stage < UNLOCK_STAGE.done) this.#relay.say({ type: "skip" });
  };

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const at = (stage: number): boolean => m.stage >= stage;
    const done = at(UNLOCK_STAGE.done);
    return html`<div class="page" ?data-playing=${!done} @click=${this.#onClick}>
      <h1 class="title" ?data-shown=${at(UNLOCK_STAGE.sealed)}>${m.title.toLocaleUpperCase()}</h1>
      <div class="body">
        <div class="boxes">
          ${m.boxes.map(
            (box, index) =>
              html`<mc-unlock-box
                ?compact=${index > 0}
                ?calm=${m.reduced}
                .box=${box}
                .kicker=${m.boxKicker}
                .stage=${m.stage}
              ></mc-unlock-box>`,
          )}
        </div>
        <div class="content">
          ${
            m.heroes.length > 0
              ? html`<mc-unlock-shelf
                  class="heroes"
                  .label=${m.heroesLabel}
                  ?shown=${at(UNLOCK_STAGE.heroes)}
                  ?calm=${m.reduced}
                >
                  ${m.heroes.map((hero) => html`<mc-unlock-hero .hero=${hero}></mc-unlock-hero>`)}
                </mc-unlock-shelf>`
              : nothing
          }
          ${
            m.scenarios.length > 0
              ? html`<mc-unlock-shelf
                  class="scenarios"
                  variant="wide"
                  .label=${m.scenariosLabel}
                  ?shown=${at(UNLOCK_STAGE.scenarios)}
                  ?calm=${m.reduced}
                >
                  ${m.scenarios.map((scenario) => html`<mc-unlock-scenario .scenario=${scenario}></mc-unlock-scenario>`)}
                </mc-unlock-shelf>`
              : nothing
          }
          ${
            m.rewards.expert || m.rewards.points
              ? html`<div class="rewards">
                  ${
                    m.rewards.expert
                      ? html`<mc-unlock-badge
                          kind="expert"
                          .text=${m.rewards.expert}
                          ?shown=${at(UNLOCK_STAGE.rewards)}
                          ?calm=${m.reduced}
                        ></mc-unlock-badge>`
                      : nothing
                  }
                  ${
                    m.rewards.points
                      ? html`<mc-unlock-badge
                          kind="points"
                          .text=${m.rewards.points}
                          ?shown=${at(UNLOCK_STAGE.rewards)}
                          ?calm=${m.reduced}
                        ></mc-unlock-badge>`
                      : nothing
                  }
                </div>`
              : nothing
          }
        </div>
      </div>
      <mc-unlock-actions class="foot" ?done=${done} .model=${m.actions}></mc-unlock-actions>
    </div>`;
  }
}

if (!customElements.get("mc-unlock-splash-page")) {
  customElements.define("mc-unlock-splash-page", McUnlockSplashPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-unlock-splash-page": McUnlockSplashPage;
  }
}
