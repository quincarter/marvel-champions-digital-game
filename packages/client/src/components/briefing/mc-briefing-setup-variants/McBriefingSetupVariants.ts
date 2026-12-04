import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { t } from "../../../i18n/translate.js";
import { romanStage } from "../../../view/roman-stage.js";
import "../mc-briefing-option-tile/mc-briefing-option-tile.js";
import { McBriefingSetupVariantsStyles } from "./mc-briefing-setup-variants.styles.js";
import type { SetupVariantTile } from "./mc-briefing-setup-variants.types.js";

/**
 * # Briefing setup variants
 * The Briefing's toggles for a pack scenario's optional rules (`Scenario.setupVariants`, e.g. Doom Mode, `view/campaign-setup-variant-model.ts`),
 * one framed card per variant like the easier-start card: the pack's own name and printed rule, and in words whether it is on and
 * which villain stages it uses. The model decides what applies; this only shows it and reports the press. Focus stop `setup-variant:<id>`.
 *
 * @element mc-briefing-setup-variants
 * @prop variants - `SetupVariantTile[]`.
 * @attr no-heading - Leave out the "Setup option" heading: the easier-start card above already carries it.
 * @fires mc-briefing - `{ type: "toggle-variant", id }`.
 */
export class McBriefingSetupVariants extends LitElement {
  static override styles = [ThemeStyles, McBriefingSetupVariantsStyles];

  static override properties: PropertyDeclarations = {
    variants: { attribute: false },
    noHeading: { type: Boolean, attribute: "no-heading" },
  };

  declare variants: readonly SetupVariantTile[];
  declare noHeading: boolean;

  constructor() {
    super();
    this.variants = [];
    this.noHeading = false;
  }

  override render() {
    if (this.variants.length === 0) return nothing;
    return html`${
      this.noHeading
        ? nothing
        : html`<mc-section-heading .label=${t("briefing.easier.heading").toLocaleUpperCase()}></mc-section-heading>`
    }
    ${repeat(
      this.variants,
      (variant) => variant.id,
      (variant) =>
        html`<mc-briefing-option-tile
          .tile=${{
            stop: `setup-variant:${variant.id}`,
            action: { type: "toggle-variant", id: variant.id },
            title: variant.name,
            body: `${
              variant.on
                ? variant.villainStages[0] === variant.villainStages[1]
                  ? t("briefing.variant.onOne", { stage: romanStage(variant.villainStages[0]) })
                  : t("briefing.variant.on", {
                      first: romanStage(variant.villainStages[0]),
                      last: romanStage(variant.villainStages[1]),
                    })
                : t("briefing.variant.off")
            } · ${variant.description}`,
            available: true,
            on: variant.on,
          }}
        ></mc-briefing-option-tile>`,
    )}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-briefing-setup-variants": McBriefingSetupVariants;
  }
}
