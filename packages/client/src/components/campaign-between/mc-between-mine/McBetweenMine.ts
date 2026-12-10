import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { BetweenElement } from "../shared/BetweenElement.js";
import { BetweenTextStyles } from "../shared/between.styles.js";
import type { BetweenMineModel } from "../campaign-between.types.js";
import { McBetweenMineStyles } from "./mc-between-mine.styles.js";

/**
 * # Between scenarios: my hero
 * What I may change on my own seat between games: the optional rewards (each a card I can put in my deck or leave out), the
 * deck edit (it opens the room's deck picker; the host judges the deck), a hero switch where the box offers one, and the
 * Expert deck freeze where it is optional. Nothing here is a verdict: the host accepts or refuses every request.
 *
 * @element mc-between-mine
 * @prop model - `BetweenMineModel`.
 * @fires mc-campaign-between - `{ type: "edit", seat }` (the rewards' own presses are `reward` events naming the same seat).
 */
export class McBetweenMine extends BetweenElement {
  static override styles = [BetweenTextStyles, McBetweenMineStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: BetweenMineModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #edit(kind: "deck" | "switch" | "freeze", hero: string) {
    return (event: Event) => {
      event.stopPropagation();
      this.emit({ type: "edit", seat: this.model?.seat ?? "", kind, hero });
    };
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`${
        m.rewards.length > 0
          ? html`<p class="label">${m.rewardsHeading}</p>
              <div class="options">
                ${repeat(
                  m.rewards,
                  (reward) => reward.id,
                  (reward) => html`<mc-between-option .model=${reward}></mc-between-option>`,
                )}
              </div>`
          : nothing
      }
      <div class="buttons">
        ${
          m.deck
            ? html`<mc-button
                kind="onInk"
                display
                data-stop=${m.deck.stop}
                .label=${m.deck.label.toLocaleUpperCase()}
                @mc-press=${this.#edit("deck", m.hero)}
              ></mc-button>`
            : nothing
        }
        ${m.switches.map(
          (offer) =>
            html`<mc-button
              kind="onInk"
              display
              data-stop=${offer.stop}
              .label=${offer.label.toLocaleUpperCase()}
              @mc-press=${this.#edit("switch", offer.hero)}
            ></mc-button>`,
        )}
        ${
          m.freeze
            ? html`<mc-button
                kind="onInk"
                display
                data-stop=${m.freeze.stop}
                .label=${m.freeze.label.toLocaleUpperCase()}
                @mc-press=${this.#edit("freeze", m.hero)}
              ></mc-button>`
            : nothing
        }
      </div>
      ${m.frozen ? html`<p class="body">${m.frozen}</p>` : nothing}`;
  }
}
