import { BaseStyles, BlockStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { OutsideWay, OutsideWayView } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import type { AdminChooseDetail } from "../mc-admin-choice/mc-admin-choice.types.js";
import { McAdminOutsideAccessStyles } from "./mc-admin-outside-access.styles.js";

/**
 * # Admin outside access
 * Ways to let players in from outside, one at a time: a few plain sentences and the text to copy, with this server's
 * address already in it. The panel never asks for a Cloudflare token.
 *
 * @element mc-admin-outside-access
 * @attr first - The key of the way shown before anyone chooses.
 */
export class McAdminOutsideAccess extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminOutsideAccessStyles];

  static override properties: PropertyDeclarations = {
    ways: { attribute: false },
    first: { type: String },
    chosen: { state: true },
  };

  declare ways: readonly OutsideWayView[];
  declare first: OutsideWay;
  /** What was picked here; until then, `first`. */
  declare chosen: OutsideWay | null;

  constructor() {
    super();
    this.ways = [];
    this.first = "caddy";
    this.chosen = null;
  }

  #choose = ({ detail }: CustomEvent<AdminChooseDetail>): void => {
    this.chosen = detail.value as OutsideWay;
  };

  override render() {
    const key = this.chosen ?? this.first;
    const way = this.ways.find((candidate) => candidate.key === key);
    return html`<mc-admin-choice
        .label=${text.network.access.question}
        .options=${this.ways}
        .value=${key}
        @mc-admin-choose=${this.#choose}
      ></mc-admin-choice>
      ${
        way
          ? html`<div class="way" data-way=${way.key}>
              <p>${way.intro}</p>
              ${way.blocks.map(
                ({ label, code, help }) =>
                  html`<mc-admin-copy-text .label=${label} .text=${code} .help=${help}></mc-admin-copy-text>`,
              )}
              ${way.outro ? html`<p>${way.outro}</p>` : nothing}
            </div>`
          : nothing
      }`;
  }
}
