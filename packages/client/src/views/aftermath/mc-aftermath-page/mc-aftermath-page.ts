import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/aftermath/mc-aftermath-bar/mc-aftermath-bar.js";
import "../../../components/aftermath/mc-aftermath-column/mc-aftermath-column.js";
import "../../../components/aftermath/mc-aftermath-comic/mc-aftermath-comic.js";
import "../../../components/aftermath/mc-aftermath-picker/mc-aftermath-picker.js";
import "../../../components/aftermath/mc-aftermath-story/mc-aftermath-story.js";
import { AFTERMATH_FEATURE } from "../../../components/aftermath/aftermath.feature.js";
import type { AftermathEvent } from "../../../components/aftermath/aftermath.types.js";
import type { McAftermathPicker } from "../../../components/aftermath/mc-aftermath-picker/McAftermathPicker.js";
import { McAftermathPageStyles } from "./mc-aftermath-page.styles.js";
import type { AftermathPageModel } from "./mc-aftermath-page.types.js";

/**
 * # Campaign Aftermath (page)
 * The whole screen as one element that only composes, on the ink ground: while the fold runs a line saying so; while a victory
 * question is open the issue's story panel (the villain and its closing line) beside every hero's column (or, for the collection
 * pick, the picker) over the ink action bar; once everything is logged the same layout as a summary with the forward button; and, for
 * a page-based box, the guided comic read. A phone scrolls the story and the columns as one under the stamp. The scene mounts it in
 * a `DomRegion`, sets `model`, and listens for `mc-aftermath`.
 *
 * @element mc-aftermath-page
 * @prop model - `AftermathPageModel`.
 * @attr phone - Set from the model.
 * @fires mc-aftermath - `AftermathEvent`, from any part.
 */
export class McAftermathPage extends LitElement {
  static override styles = [ThemeStyles, McAftermathPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: AftermathPageModel | null;
  declare phone: boolean;
  readonly #relay = new FeatureRelay<AftermathEvent>(this, AFTERMATH_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  /** The open collection picker, or null. */
  get picker(): McAftermathPicker | null {
    return this.renderRoot.querySelector<McAftermathPicker>("mc-aftermath-picker");
  }

  /** The scroller the stick and the page keys move. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".scroll");
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  #content(m: AftermathPageModel) {
    const content = m.content;
    if (!content) return nothing;
    if (content.kind === "nothing") return html`<p class="nothing">${content.text}</p>`;
    if (content.kind === "picker") {
      return html`<mc-aftermath-picker .seat=${content.seat} .model=${content.picker}></mc-aftermath-picker>`;
    }
    return html`<div class="columns">
      ${repeat(
        content.columns,
        (column) => column.seat,
        (column) => html`<mc-aftermath-column .model=${column}></mc-aftermath-column>`,
      )}
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const art = m.art
      ? html`<mc-picture-tile
          class="page-art"
          .picture=${{ ...m.art, cover: { x: 0.5, y: 0.2 } }}
          .frame=${0}
        ></mc-picture-tile>`
      : nothing;
    if (m.comic) {
      return html`${art}<mc-aftermath-comic ?phone=${m.phone} .model=${m.comic}></mc-aftermath-comic>`;
    }
    if (!m.content) {
      return html`${art}
        <div class="status" role="status">
          <p>${m.status ?? ""}</p>
          ${
            m.retry
              ? html`<div class="status-actions">
                  <mc-button
                    kind="primary"
                    data-stop="retry"
                    .label=${m.retry.label}
                    @mc-press=${(event: Event) => {
                      event.stopPropagation();
                      this.#relay.say({ type: "retry" });
                    }}
                  ></mc-button>
                  <mc-button
                    kind="onInk"
                    data-stop="back"
                    .label=${m.retry.back}
                    @mc-press=${(event: Event) => {
                      event.stopPropagation();
                      this.#relay.say({ type: "back" });
                    }}
                  ></mc-button>
                </div>`
              : nothing
          }
        </div>`;
    }
    return html`${art}
      <div class="main">
        <aside class="story">
          ${m.story ? html`<mc-aftermath-story .model=${m.story}></mc-aftermath-story>` : nothing}
        </aside>
        <div class="right">
          <div class="scroll">
            ${m.story ? html`<mc-aftermath-story class="inline-story" .model=${m.story}></mc-aftermath-story>` : nothing}
            <div class="content">${this.#content(m)}</div>
          </div>
          ${m.bar ? html`<mc-aftermath-bar ?phone=${m.phone} .model=${m.bar}></mc-aftermath-bar>` : nothing}
        </div>
      </div>
      ${
        m.stamp
          ? html`<div class="stamp">
              <mc-stamp tone="heal" .label=${m.stamp.won}></mc-stamp>
              ${m.stamp.logged ? html`<mc-stamp tone="outline" .label=${m.stamp.logged}></mc-stamp>` : nothing}
            </div>`
          : nothing
      }`;
  }
}

if (!customElements.get("mc-aftermath-page")) {
  customElements.define("mc-aftermath-page", McAftermathPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-aftermath-page": McAftermathPage;
  }
}
