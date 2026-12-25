import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { RUN_FEATURE } from "../run.feature.js";
import type { MapActionModel, RunPlateModel } from "../run-map.types.js";
import type { RunEvent } from "../run.types.js";
import { McRunPlateStyles } from "./mc-run-plate.styles.js";

const eventOf = (action: MapActionModel): RunEvent => {
  switch (action.type) {
    case "read":
    case "open":
      return { type: action.type, nodeId: action.target };
    case "place":
      return { type: "place", placeId: action.target };
    default:
      return { type: action.type };
  }
};

/**
 * # Run plate
 * The caption under the campaign map (#1688): the selected place's issue and state, its title, what it remembers of the
 * run (or what waits there), the cards bought there (a press reads one), and what can be done. Its height is fixed, so choosing another place
 * never moves the map; longer words scroll inside it.
 *
 * @element mc-run-plate
 * @prop model - `RunPlateModel`.
 * @attr phone - The words over the buttons rather than beside them.
 * @fires mc-run - `RunEvent`.
 */
export class McRunPlate extends LitElement {
  static override styles = [ThemeStyles, McRunPlateStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: RunPlateModel | null;
  declare phone: boolean;
  readonly #relay = new FeatureRelay<RunEvent>(this, RUN_FEATURE);

  /** The words, when there are more of them than fit. */
  get scroller(): HTMLElement | null {
    const words = this.renderRoot.querySelector<HTMLElement>(".words");
    return words && words.scrollHeight > words.clientHeight ? words : null;
  }

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="plate" style=${styleMap({ "--glow": m.glow })}>
      <div class="words" aria-live="polite">
        <p class="kicker">${m.kicker}</p>
        <h2 class="title">${m.title}</h2>
        ${m.lines.map((line) => html`<p class="line">${line}</p>`)}
      </div>
      ${
        m.cards.length > 0
          ? html`<ul class="cards">
              ${m.cards.map(
                (card) =>
                  html`<li>
                    <button
                      type="button"
                      data-stop=${`card:${card.cardId}`}
                      aria-label=${`${card.hero}: ${card.name}`}
                      @click=${(event: Event) => {
                        event.stopPropagation();
                        this.#relay.say({ type: "inspect", cardId: card.cardId });
                      }}
                    >
                      <mc-picture-tile
                        .picture=${card.picture}
                        .frame=${0}
                        fit="contain"
                        card-id=${card.cardId}
                      ></mc-picture-tile>
                      <span class="hero">${card.hero}</span>
                    </button>
                  </li>`,
              )}
            </ul>`
          : nothing
      }
      ${
        m.actions.length > 0
          ? html`<div class="actions">
              ${m.actions.map(
                (action) =>
                  html`<mc-hint-button
                    class=${action.primary ? "main" : "side"}
                    kind=${action.primary ? "primary" : "secondary"}
                    display
                    wrap
                    data-stop=${action.stop}
                    .label=${action.label.toLocaleUpperCase()}
                    .glyph=${action.glyph}
                    @mc-press=${(event: Event) => {
                      event.stopPropagation();
                      this.#relay.say(eventOf(action));
                    }}
                  ></mc-hint-button>`,
              )}
            </div>`
          : nothing
      }
    </div>`;
  }
}
