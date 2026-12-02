import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { switchRow } from "../../../dom/switch-row.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { ROSTER_FEATURE } from "../roster.feature.js";
import type { RosterEvent, RosterHouseRulesModel } from "../roster.types.js";
import { McRosterHouseRulesStyles } from "./mc-roster-house-rules.styles.js";

/**
 * # Roster house rules
 * The campaign's house rules, picked as the roster is signed and then locked for the whole run: a heading, the line that says
 * so, and one ON / OFF switch row per installed rule (title, what it changes, the state in words, never colour alone). A tap
 * flips one; the page's scene keeps the pick and signs it into the run. Each row is a focus stop `house-rule:<id>`.
 *
 * @element mc-roster-house-rules
 * @prop model - `RosterHouseRulesModel`.
 * @fires mc-roster - `{ type: "house-rule", id }`.
 */
export class McRosterHouseRules extends LitElement {
  static override styles = [ThemeStyles, McRosterHouseRulesStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: RosterHouseRulesModel | null;

  constructor() {
    super();
    this.model = null;
    new FeatureRelay<RosterEvent>(this, ROSTER_FEATURE);
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h2 class="heading">${m.heading.toLocaleUpperCase()}</h2>
      <p class="note">${m.note}</p>
      <div class="rows">
        ${repeat(
          m.rules,
          (rule) => rule.id,
          (rule) =>
            switchRow({
              rowId: `house-rule:${rule.id}`,
              stop: rule.stop,
              title: rule.name,
              detail: rule.description,
              state: rule.state,
              on: rule.on,
              paper: true,
              action: { type: "house-rule", id: rule.id } satisfies RosterEvent,
            }),
        )}
      </div>`;
  }
}
