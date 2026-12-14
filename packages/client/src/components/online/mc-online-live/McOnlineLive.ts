import { ThemeStyles, type McListRowModel } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { type OnlineEventDetail } from "../shared/online-events.types.js";
import { ONLINE_FEATURE } from "../shared/online-events.feature.js";
import { McOnlineLiveStyles } from "./mc-online-live.styles.js";
import type { OnlineLiveModel } from "./mc-online-live.types.js";

/**
 * # Online live list
 * The "Live now" panel: a heading, then one `mc-list-row` per room (this device's recent rooms, then the public ones),
 * each with its own Rejoin / Join / Watch button in the row's `trailing` slot, or two lines saying there are none. A
 * row's button is the focus stop `live:<code>:<action>` and says `{ type: "live", target }`. With a self-hosted server in
 * use, the switch `live-both` above them lists the official server's rooms too, and each row
 * wears a badge saying which server it is on. The list scrolls natively.
 *
 * Needs `@mc/ui` defined (`mc-section-header`, `mc-list-row`, `mc-chip`, `mc-empty-state`).
 *
 * @element mc-online-live
 * @prop model - The rows or the empty note (`OnlineLiveModel`).
 * A model with `look` (#956, the LAN list before the player lets the app use the network) shows that line and the chip
 * `lan-look` instead of the rows. A row with a `url` is a LAN row: its stop is `lan:<code>:<action>:<url>` and it says
 * `{ type: "lan", target, url }`.
 *
 * @fires mc-online - `{ type: "live", target, server }`, `{ type: "lan", target, url }`, `{ type: "lan-look" }`, or
 *   `{ type: "both", on }` from the switch.
 */
export class McOnlineLive extends LitElement {
  static override styles = [ThemeStyles, McOnlineLiveStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: OnlineLiveModel | null;

  constructor() {
    super();
    this.model = null;
    new FeatureRelay<OnlineEventDetail>(this, ONLINE_FEATURE);
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-section-header label=${m.heading} .size=${22}></mc-section-header>
      ${m.ping ? html`<div class="ping">${m.ping}</div>` : nothing}
      ${
        m.both
          ? html`<mc-chip
              class="both"
              .stop=${"live-both"}
              .label=${m.both.label}
              .action=${{ type: "both", on: !m.both.on } satisfies OnlineEventDetail}
              ?selected=${m.both.on}
              ?disabled=${m.both.disabled}
            ></mc-chip>`
          : nothing
      }
      ${
        m.look
          ? html`<mc-empty-state .message=${m.look.body}></mc-empty-state>
              <mc-chip
                class="both"
                .stop=${"lan-look"}
                .label=${m.look.label}
                .action=${{ type: "lan-look" } satisfies OnlineEventDetail}
                ?disabled=${m.look.disabled}
              ></mc-chip>`
          : m.rows.length === 0
            ? html`<mc-empty-state .message=${m.emptyTitle} .detail=${m.emptyBody}></mc-empty-state>`
            : html`<div class="rows">
                ${repeat(
                  m.rows,
                  (row) => row.key,
                  (row) =>
                    html`<mc-list-row
                      .model=${
                        {
                          leading: row.badge,
                          title: row.title,
                          detail: row.detail,
                          open: true,
                          active: false,
                          ...(row.server
                            ? {
                                stamp: {
                                  label: row.server.label,
                                  tone: row.server.id === "official" ? "ink" : "parchment",
                                },
                              }
                            : // A room with a password wears the lock where the server badge would be (#1454).
                              row.lock
                              ? { stamp: { label: row.lock, tone: "parchment" } }
                              : {}),
                        } satisfies McListRowModel
                      }
                    >
                      <mc-chip
                        slot="trailing"
                        .stop=${row.key}
                        .label=${row.actionLabel}
                        .action=${
                          (row.url === undefined
                            ? {
                                type: "live",
                                target: row.target,
                                ...(row.server ? { server: row.server.id } : {}),
                              }
                            : { type: "lan", target: row.target, url: row.url }) satisfies OnlineEventDetail
                        }
                        ?disabled=${row.disabled}
                      ></mc-chip>
                    </mc-list-row>`,
                )}
              </div>`
      }`;
  }
}
