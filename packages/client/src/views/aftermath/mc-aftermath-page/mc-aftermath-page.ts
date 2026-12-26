import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { watchScreen, type ScreenWatch } from "../../../dom/screen-watch.js";
import { EntranceController } from "../../../components/campaign/shared/entrance.controller.js";
import { EntranceStyles } from "../../../components/campaign/shared/entrance.styles.js";
import "../../../components/aftermath/mc-aftermath-bar/mc-aftermath-bar.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import "../../../components/aftermath/mc-aftermath-column/mc-aftermath-column.js";
import "../../../components/aftermath/mc-aftermath-comic/mc-aftermath-comic.js";
import "../../../components/aftermath/mc-aftermath-picker/mc-aftermath-picker.js";
import "../../../components/aftermath/mc-aftermath-recap/mc-aftermath-recap.js";
import "../../../components/aftermath/mc-aftermath-room/mc-aftermath-room.js";
import "../../../components/aftermath/mc-aftermath-story/mc-aftermath-story.js";
import { momentTemplate } from "../../../components/campaign/moments/moment-template.js";
import { AFTERMATH_FEATURE } from "../../../components/aftermath/aftermath.feature.js";
import type { AftermathEvent } from "../../../components/aftermath/aftermath.types.js";
import type { McAftermathComic } from "../../../components/aftermath/mc-aftermath-comic/McAftermathComic.js";
import type { McAftermathPicker } from "../../../components/aftermath/mc-aftermath-picker/McAftermathPicker.js";
import { McAftermathPageStyles } from "./mc-aftermath-page.styles.js";
import type { AftermathPageModel } from "./mc-aftermath-page.types.js";

/**
 * # Campaign Aftermath (page)
 * The whole screen as one element that only composes, on the ink ground: while the fold runs a line saying so; while a victory
 * question is open the issue's story panel (the villain and its closing line) beside every hero's column (or, for the collection
 * pick, the picker) over the ink action bar; once everything is logged the same layout as a summary, with what went in
 * the log and why under the picks and the forward button, with the campaign's signature moment (#1682, where it has
 * one) above them; and, for a page-based box, the guided comic read. A phone
 * scrolls the story and the columns as one under the stamp. The routed screen (`mc-aftermath-route`) sets `model` and
 * listens for `mc-aftermath`.
 *
 * @element mc-aftermath-page
 * @prop model - `AftermathPageModel`.
 * @attr phone - Set from the model.
 * @attr entering - While a phase arrives (`question`, `log` or `comic`), set by the entrance.
 * @fires mc-aftermath - `AftermathEvent`, from any part.
 * @fires mc-aftermath-rendered - The page is in its final place after an entrance.
 */
export class McAftermathPage extends LitElement {
  static override styles = [ThemeStyles, EntranceStyles, McAftermathPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
    comic: { type: Boolean, reflect: true },
  };

  declare model: AftermathPageModel | null;
  declare phone: boolean;
  /** The guided comic read is up: the page is clear, its stage carries the comic picture the screen puts there. */
  declare comic: boolean;
  readonly #relay = new FeatureRelay<AftermathEvent>(this, AFTERMATH_FEATURE);

  readonly #entrance = new EntranceController(this, {
    durationMs: 1200,
    onDone: () => this.dispatchEvent(new Event("mc-aftermath-rendered")),
  });

  constructor() {
    super();
    this.model = null;
    this.phone = false;
    this.comic = false;
  }

  /** A screen as short as a phone held sideways. */
  #short: ScreenWatch | null = null;

  override connectedCallback(): void {
    super.connectedCallback();
    this.#short = watchScreen(
      this,
      (screen) => screen.height <= 500,
      () => this.requestUpdate(),
    );
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#short?.stop();
    this.#short = null;
  }

  /** The open collection picker, or null. */
  get picker(): McAftermathPicker | null {
    return this.renderRoot.querySelector<McAftermathPicker>("mc-aftermath-picker");
  }

  /** The comic summary's stage, where the screen puts the comic page and its lettering; null outside the comic. */
  get comicStage(): HTMLElement | null {
    return this.renderRoot.querySelector<McAftermathComic>("mc-aftermath-comic")?.stage ?? null;
  }

  /** The scroller the stick and the page keys move. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".scroll");
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
    const m = this.model;
    this.comic = m?.comic != null;
    if (!m) return;
    this.style.setProperty("--mc-heading-rule", m.accent ?? "");
    // Before the render, so the first frame already starts from the beginning.
    const still = m.reducedMotion ?? false;
    if (m.comic) this.#entrance.play(still, undefined, { name: "comic" });
    else if (m.content) {
      if (m.bar?.action === "next") this.#entrance.play(still, undefined, { name: "log", durationMs: 2100 });
      else this.#entrance.play(still, undefined, { name: "question" });
    }
  }

  #content(m: AftermathPageModel) {
    const content = m.content;
    if (!content) return nothing;
    if (content.kind === "nothing")
      return content.text === null ? nothing : html`<p class="nothing">${content.text}</p>`;
    if (content.kind === "picker") {
      return html`<mc-aftermath-picker .seat=${content.seat} .model=${content.picker}></mc-aftermath-picker>`;
    }
    return html`<div class="columns mc-enter-rows">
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
      // The comic page fills the stage: no faded art over it.
      return html`<mc-aftermath-comic ?phone=${m.phone} .model=${m.comic}></mc-aftermath-comic>`;
    }
    if (!m.content) {
      return html`${art}<mc-campaign-status
          kind=${m.retry ? "error" : "loading"}
          .message=${m.status ?? ""}
          .retryLabel=${m.retry?.label ?? ""}
          .backLabel=${m.retry?.back ?? ""}
          @mc-campaign-retry=${(event: Event) => {
            event.stopPropagation();
            this.#relay.say({ type: "retry" });
          }}
          @mc-campaign-back=${(event: Event) => {
            event.stopPropagation();
            this.#relay.say({ type: "back" });
          }}
        ></mc-campaign-status>`;
    }
    // Held sideways, a phone's story panel would fill the screen and the moment would play unseen under it (#1682).
    const storyLast = m.phone && m.moment != null && this.#short?.matches === true;
    const inline = m.story
      ? html`<mc-aftermath-story class="inline-story" .model=${m.story}></mc-aftermath-story>`
      : nothing;
    return html`${art}
      <div class="main">
        <aside class="story">
          ${m.story ? html`<mc-aftermath-story .model=${m.story}></mc-aftermath-story>` : nothing}
        </aside>
        <div class="right">
          <div class="scroll">
            ${storyLast ? nothing : inline}
            <div class="content">
              ${m.room ? html`<mc-aftermath-room .model=${m.room}></mc-aftermath-room>` : nothing}
              ${momentTemplate(m.moment)}${this.#content(m)}
              ${m.recap ? html`<mc-aftermath-recap .model=${m.recap}></mc-aftermath-recap>` : nothing}
            </div>
            ${storyLast ? inline : nothing}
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
