import { html, nothing, type PropertyDeclarations } from "lit";
import { BriefingElement } from "../shared/BriefingElement.js";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles, type PictureSource } from "@mc/ui";
import { t } from "../../../i18n/translate.js";
import type { RoleBuildView } from "../../../view/campaign-role-build-model.js";
import { BriefingTextStyles } from "../shared/briefing.styles.js";
import "../mc-briefing-role-build-option/mc-briefing-role-build-option.js";
import { McBriefingRoleBuildListStyles } from "./mc-briefing-role-build-list.styles.js";
import type { RoleBuildListModel } from "./mc-briefing-role-build-list.types.js";

const NONE: PictureSource = { src: null };

/**
 * # Briefing role-building list
 * Role-building card list: a "Recommended for you" group (a picture, a RECOMMENDED tag, the name, a one-line reason, Inspect and
 * Take) and then every other card as a grid of pictures with name, cost and aspect, and a Take button each. A tap on a picture or
 * its name reads the card in Inspect (which offers "Take this card"); only Take opens the confirm step. Every card keeps its stops:
 * `rb-card:<id>` (the picture), `rb-take:<id>`, `rb-inspect:<id>` (recommended) and `rb-read:<id>` (a grid card name and cost).
 *
 * @element mc-briefing-role-build-list
 * @prop model - `RoleBuildListModel`.
 * @fires mc-briefing-step - `{ type: "take", id }`.
 * @fires mc-briefing - `{ type: "inspect", cardId, name, choice }`, from a picture, a name or Inspect.
 */
export class McBriefingRoleBuildList extends BriefingElement {
  static override styles = [ThemeStyles, BriefingTextStyles, McBriefingRoleBuildListStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: RoleBuildListModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The section label above a group: "RECOMMENDED FOR YOU", then "ALL OTHER EVENTS" (or "ALL EVENTS" with none recommended). */
  #label(view: RoleBuildView, first: boolean): string {
    if (first && view.recommended.length > 0) return t("briefing.call.build.recommendedHeading");
    const key = view.recommended.length > 0 ? "others" : "all";
    return t(`briefing.call.build.${key}_${view.noun}` as "briefing.call.build.others_event");
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const { view, pictures } = m;
    return html`${
      view.recommended.length > 0
        ? html`<span class="group-label">${this.#label(view, true).toLocaleUpperCase()}</span> ${repeat(
              view.recommended,
              (card) => card.id,
              (card) =>
                html`<mc-briefing-role-build-option
                  recommended
                  .card=${card}
                  .picture=${pictures.get(card.id) ?? NONE}
                ></mc-briefing-role-build-option>`,
            )}`
        : nothing
    }
    ${
      view.rest.length > 0
        ? html`<span class="group-label">${this.#label(view, false).toLocaleUpperCase()}</span>
            <div class="grid">
              ${repeat(
                view.rest,
                (card) => card.id,
                (card) =>
                  html`<mc-briefing-role-build-option
                    .card=${card}
                    .picture=${pictures.get(card.id) ?? NONE}
                  ></mc-briefing-role-build-option>`,
              )}
            </div>`
        : nothing
    }`;
  }
}
