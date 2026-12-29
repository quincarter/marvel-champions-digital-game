import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { t } from "../../../i18n/translate.js";
import "../mc-briefing-card-thumb/mc-briefing-card-thumb.js";
import { McBriefingInPlayStyles } from "./mc-briefing-in-play.styles.js";
import type { InPlayCard } from "./mc-briefing-in-play.types.js";

/** One card may lie there twice, at two stages (Venom Goblin's Manhattan schemes). */
const keyOf = ({ cardId, face }: InPlayCard): string =>
  face.kind === "mainSchemeStage" && face.stageIndex > 0 ? `${cardId}:${face.stageIndex}` : cardId;

/**
 * # Briefing in play when you start
 * The cards certain to be on the table once setup ends, as pictures. A tap or hold opens one in Inspect; on desktop the mouse over it
 * raises the card hover popover (`mc-briefing-card-thumb`). Nothing is drawn with no cards.
 *
 * @element mc-briefing-in-play
 * @prop cards - `InPlayCard[]`.
 * @fires mc-pressed - From a card, with the inspect detail.
 */
export class McBriefingInPlay extends LitElement {
  static override styles = [ThemeStyles, McBriefingInPlayStyles];

  static override properties: PropertyDeclarations = {
    cards: { attribute: false },
  };

  declare cards: readonly InPlayCard[];

  constructor() {
    super();
    this.cards = [];
  }

  override render() {
    if (this.cards.length === 0) return nothing;
    return html`<h3 class="display">${t("briefing.inPlay")}</h3>
      <div class="cards">
        ${repeat(
          this.cards,
          (card) => keyOf(card),
          (card) =>
            html`<mc-briefing-card-thumb
              .stop=${`in-play:${keyOf(card)}`}
              .card=${{ cardId: card.cardId, name: card.name, face: card.face }}
              .picture=${card.picture}
              shape=${card.wide ? "landscape" : "portrait"}
            ></mc-briefing-card-thumb>`,
        )}
      </div>`;
  }
}
