import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { BuilderElement } from "../shared/BuilderElement.js";
import { McKeepRecordStyles } from "./mc-keep-record.styles.js";
import type { KeepRecordModel } from "./mc-keep-record.types.js";

/**
 * # Keep record
 * On a copied deck, whether its record carries on the one of the deck it came from (#1827). Save decides by how much
 * changed until the player presses it.
 *
 * Focus stop: `keep-record`.
 *
 * @element mc-keep-record
 * @prop model - The row (`KeepRecordModel`), or null on a deck with nothing to carry on.
 * @attr on-dark - On the wide rail's ink ground.
 * @fires mc-deck-builder - `keep-record` `{ keep }`.
 */
export class McKeepRecord extends BuilderElement {
  static override styles = [ThemeStyles, McKeepRecordStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    onDark: { type: Boolean, attribute: "on-dark", reflect: true },
  };

  declare model: KeepRecordModel | null;
  declare onDark: boolean;

  constructor() {
    super();
    this.model = null;
    this.onDark = false;
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    return html`<mc-check-row
      wrap
      data-stop="keep-record"
      .name=${model.label}
      .meta=${model.detail}
      ?checked=${model.keep}
      ?onink=${this.onDark}
      .action=${{ type: "keep-record" }}
      @mc-pressed=${this.send({ type: "keep-record", keep: !model.keep })}
    ></mc-check-row>`;
  }
}
