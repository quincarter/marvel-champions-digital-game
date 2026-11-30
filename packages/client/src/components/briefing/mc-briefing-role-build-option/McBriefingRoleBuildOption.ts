import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles, type PictureSource } from "@mc/ui";
import { t } from "../../../i18n/translate.js";
import type { RoleBuildCardView } from "../../../view/campaign-role-build-model.js";
import { inspectOf, raiseStep, type BriefingCard } from "../briefing.types.js";
import { BriefingElement } from "../shared/BriefingElement.js";
import { BriefingTextStyles } from "../shared/briefing.styles.js";
import "../mc-briefing-card-thumb/mc-briefing-card-thumb.js";
import { costLineOf } from "../mc-briefing-role-build-list/cost-line.js";
import { McBriefingRoleBuildOptionStyles } from "./mc-briefing-role-build-option.styles.js";

const NONE: PictureSource = { src: null };

/**
 * # Briefing role-building option
 * One role-building card, in the one presentation both groups share: the card picture (a tap or hold reads it in Inspect,
 * which offers "Take this card"), the name and a Take button, as the `recommended` layout (a RECOMMENDED tag, a reason and
 * an Inspect button beside Take) or as a grid cell (the name and cost read the card too). Only Take raises the step that
 * opens the confirm. Stops: `rb-card:<id>` (the picture), `rb-take:<id>`, `rb-inspect:<id>` (recommended) and `rb-read:<id>`
 * (a cell's name and cost).
 *
 * @element mc-briefing-role-build-option
 * @prop card - `RoleBuildCardView`.
 * @prop picture - The card picture.
 * @attr recommended - The recommended layout.
 * @fires mc-briefing-step - `{ type: "take", id }`.
 * @fires mc-briefing - `{ type: "inspect", cardId, name, choice }`.
 */
export class McBriefingRoleBuildOption extends BriefingElement {
  static override styles = [ThemeStyles, BriefingTextStyles, McBriefingRoleBuildOptionStyles];

  static override properties: PropertyDeclarations = {
    card: { attribute: false },
    picture: { attribute: false },
    recommended: { type: Boolean, reflect: true },
  };

  declare card: RoleBuildCardView | null;
  declare picture: PictureSource | null;
  declare recommended: boolean;

  constructor() {
    super();
    this.card = null;
    this.picture = null;
    this.recommended = false;
  }

  #inspectCard(card: RoleBuildCardView): BriefingCard {
    return { cardId: card.id, name: card.name, choice: { optionId: card.id, label: t("briefing.call.takeThis") } };
  }

  #take(card: RoleBuildCardView) {
    return html`<mc-button
      kind=${this.recommended ? "primary" : "secondary"}
      data-stop=${`rb-take:${card.id}`}
      .label=${t("briefing.call.take")}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        raiseStep(this, { type: "take", id: card.id });
      }}
    ></mc-button>`;
  }

  #thumb(card: RoleBuildCardView) {
    return html`<mc-briefing-card-thumb
      class="art"
      .stop=${`rb-card:${card.id}`}
      .card=${this.#inspectCard(card)}
      .picture=${this.picture ?? NONE}
      badge
    ></mc-briefing-card-thumb>`;
  }

  override render() {
    const card = this.card;
    if (!card) return nothing;
    if (this.recommended) {
      return html`<div class="rec">
        ${this.#thumb(card)}
        <div class="rec-text">
          <span class="tag">${t("briefing.call.build.recommended").toLocaleUpperCase()}</span>
          <span class="rec-name">${card.label}</span>
          <span class="reason">${card.reason ?? ""}</span>
          <div class="rec-buttons">
            <mc-button
              kind="quiet"
              data-stop=${`rb-inspect:${card.id}`}
              .label=${t("decks.card.inspect")}
              @mc-press=${(event: Event) => {
                event.stopPropagation();
                this.emit(inspectOf(this.#inspectCard(card)));
              }}
            ></mc-button>
            ${this.#take(card)}
          </div>
        </div>
      </div>`;
    }
    const detail = inspectOf(this.#inspectCard(card));
    return html`<div class="cell">
      ${this.#thumb(card)}
      <div class="read-block">
        <mc-hit-area class="read" .stop=${`rb-read:${card.id}`} .action=${detail} .holdAction=${detail}></mc-hit-area>
        <span class="cell-name">${card.label}</span>
        <span class="cell-cost">${costLineOf(card)}</span>
      </div>
      ${this.#take(card)}
    </div>`;
  }
}
