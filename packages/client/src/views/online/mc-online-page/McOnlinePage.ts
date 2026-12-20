import { ThemeStyles, type McTextField } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { ONLINE_FEATURE } from "../../../components/online/shared/online-events.feature.js";
import { onlineEvent, type OnlineEventDetail } from "../../../components/online/shared/online-events.types.js";
import "../../../components/online/mc-online-seat/mc-online-seat.js";
import "../../../components/online/mc-online-name-row/mc-online-name-row.js";
import "../../../components/online/mc-online-host/mc-online-host.js";
import "../../../components/online/mc-online-join/mc-online-join.js";
import "../../../components/online/mc-online-live/mc-online-live.js";
import type { McOnlineLive } from "../../../components/online/mc-online-live/McOnlineLive.js";
import type { McOnlineJoin } from "../../../components/online/mc-online-join/McOnlineJoin.js";
import { McOnlinePageStyles } from "./mc-online-page.styles.js";
import type { OnlinePageModel } from "./mc-online-page.types.js";

/**
 * # Play online (page)
 * The whole screen as one element that only composes: the ink top bar (Back and the title), a faded picture behind, and
 * two panels, the controls (the seat card when a seat is waiting, name, room server, Host, Join and a message line) and
 * "Live now" (with "LAN games" above it where the device can look for them, #956). A wide screen sets "Live now" at the left
 * and the controls at the right; a phone or a portrait tablet stacks the controls over "Live now". The page scrolls
 * natively. The scene mounts it, sets `model` and listens for `mc-online` (and the code field's `mc-field-focus`, which
 * passes through).
 *
 * Needs `@mc/ui` defined (`mc-top-bar`, `mc-text-field`, `mc-chip`, `mc-list-row`, ...).
 *
 * @element mc-online-page
 * @prop model - `OnlinePageModel`.
 * @attr layout - split | stacked (reflected from the model).
 * @attr phone - A phone's bar and gutters (reflected).
 * @fires mc-online - Any section's `OnlineEventDetail`.
 */
export class McOnlinePage extends LitElement {
  static override styles = [ThemeStyles, McOnlinePageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    layout: { type: String, reflect: true },
    phone: { type: Boolean, reflect: true },
  };

  declare model: OnlinePageModel | null;
  declare layout: "split" | "stacked";
  declare phone: boolean;

  constructor() {
    super();
    this.model = null;
    this.layout = "stacked";
    this.phone = false;
    new FeatureRelay<OnlineEventDetail>(this, ONLINE_FEATURE);
  }

  /** The room-code field, for the scene's `restoreValue`, its caret and the pad's way out of it. */
  get codeField(): McTextField | null {
    return this.renderRoot.querySelector<McOnlineJoin>("mc-online-join")?.field ?? null;
  }

  /** The page's scrolling box, for the pad's stick and paging. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  /** Closes an open Live now row menu; returns the stop of its "⋯" chip (focus goes back there), or null when none was open. */
  closeMenu(): string | null {
    for (const live of this.renderRoot.querySelectorAll<McOnlineLive>("mc-online-live")) {
      const stop = live.closeMenu();
      if (stop !== null) return stop;
    }
    return null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model") || !this.model) return;
    this.layout = this.model.layout;
    this.phone = this.model.phone;
    const art = this.model.backdrop;
    if (art) this.style.setProperty("--online-backdrop", `url("${art}")`);
    else this.style.removeProperty("--online-backdrop");
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="backdrop"></div>
      <mc-top-bar
        class="bar"
        .heading=${m.bar.title}
        .backLabel=${m.bar.backLabel}
        .backGlyph=${m.bar.backGlyph}
        ?compact=${m.phone}
        @mc-press=${(event: Event) => {
          event.stopPropagation();
          this.dispatchEvent(onlineEvent({ type: "back" }));
        }}
      ></mc-top-bar>
      <div class="body scroller" tabindex="-1">
        <div class="content">
          <section class="panel controls">
            ${
              m.seat
                ? html`<mc-online-seat
                    .heading=${m.seat.heading}
                    .detail=${m.seat.detail}
                    .label=${m.seat.label}
                    .target=${m.seat.target}
                    ?disabled=${m.busy}
                  ></mc-online-seat>`
                : nothing
            }
            <mc-online-name-row
              .label=${m.name.label}
              .changeLabel=${m.name.changeLabel}
              ?disabled=${m.busy}
            ></mc-online-name-row>
            <mc-online-name-row
              kind="server"
              .label=${m.server.label}
              .changeLabel=${m.server.changeLabel}
              ?disabled=${m.busy}
            ></mc-online-name-row>
            <mc-online-host
              .detail=${m.host.detail}
              .label=${m.host.label}
              .lanDetail=${m.host.lan?.detail ?? ""}
              .lanLabel=${m.host.lan?.label ?? ""}
              ?disabled=${m.busy}
            ></mc-online-host>
            <mc-online-join
              .detail=${m.join.detail}
              .value=${m.join.code}
              .placeholder=${m.join.placeholder}
              .goLabel=${m.join.goLabel}
              ?disabled=${m.busy}
            ></mc-online-join>
            <mc-chip
              class="lan-support"
              .stop=${"lan-support"}
              .label=${m.lanSupport}
              .action=${{ type: "lan-support" } satisfies OnlineEventDetail}
            ></mc-chip>
            ${m.message ? html`<p class="message" role="status">${m.message}</p>` : nothing}
            ${
              m.elsewhere
                ? html`<mc-chip
                    class="elsewhere"
                    .stop=${"elsewhere"}
                    .label=${m.elsewhere}
                    .action=${{ type: "elsewhere" } satisfies OnlineEventDetail}
                  ></mc-chip>`
                : nothing
            }
          </section>
          <section class="panel live">
            ${m.lan ? html`<mc-online-live class="lan" .model=${m.lan}></mc-online-live>` : nothing}
            <mc-online-live .model=${m.live}></mc-online-live>
          </section>
        </div>
      </div>`;
  }
}
