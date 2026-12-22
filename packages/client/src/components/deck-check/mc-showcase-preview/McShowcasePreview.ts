import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { watchScreen, type ScreenSize, type ScreenWatch } from "../../../dom/screen-watch.js";
import { DeckCheckElement } from "../shared/DeckCheckElement.js";
import { McShowcasePreviewStyles } from "./mc-showcase-preview.styles.js";
import type {
  McShowcasePreviewProps,
  ShowcasePreviewAction,
  ShowcasePreviewModel,
} from "./mc-showcase-preview.types.js";

/**
 * A short, wide screen (a phone held sideways): the picture would get a sliver of height over the stacked controls, so
 * it takes the full height on the left and the title, the switch and the buttons stack on its right.
 */
export const isShowcaseSideScreen = ({ width, height }: ScreenSize): boolean => width > height && height <= 500;

/**
 * # Showcase preview
 * The deck picture (#1556), shown before it leaves the game: the picture whole, the "Show usage" switch, and the
 * hand-out buttons (Save and Copy on a computer, Share on a phone), with Close. A shared `mc-dialog`: its scrim takes
 * every press, a tap on it (or a swipe down from the grab handle) closes the preview, and the dialog owns the modal's
 * role, focus entry and restore. Deck check's focus route keeps Tab; each control is a focus stop
 * (`showcase-usage`, `showcase-save`, `showcase-copy`, `showcase-share`, `showcase-retry`, `showcase-close`).
 *
 * On a short, wide screen (`isShowcaseSideScreen`) it lays out side by side (`layout="side"`): the picture on the left at
 * the full height, the title and controls on the right. Elsewhere (`layout="stack"`) the controls sit under it.
 *
 * @element mc-showcase-preview
 * @attr layout - stack | side, set from the screen's shape (read only).
 * @fires mc-deck-check - `{ type: "showcase-preview", action }`.
 */
export class McShowcasePreview extends DeckCheckElement implements McShowcasePreviewProps {
  static override styles = [ThemeStyles, McShowcasePreviewStyles];

  static override properties: PropertyDeclarations = {
    preview: { attribute: false },
    layout: { type: String, reflect: true },
  };

  declare preview: ShowcasePreviewModel | null;
  declare layout: "stack" | "side";
  #screen: ScreenWatch | null = null;

  constructor() {
    super();
    this.preview = null;
    this.layout = "stack";
  }

  /** The control that had focus when the layout changed, focused again once the new layout has drawn it. */
  #refocus: string | null = null;

  #onShape = (): void => {
    const layout = this.#screen?.matches ? "side" : "stack";
    if (layout === this.layout) return;
    // Each layout draws its own controls: the focused one is replaced, so its key is kept to focus the new one.
    this.#refocus = this.shadowRoot?.activeElement?.closest("[data-key]")?.getAttribute("data-key") ?? null;
    this.layout = layout;
  };

  override connectedCallback(): void {
    super.connectedCallback();
    this.#screen = watchScreen(this, isShowcaseSideScreen, this.#onShape);
    this.#onShape();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#screen?.stop();
    this.#screen = null;
  }

  protected override updated(): void {
    super.updated();
    const key = this.#refocus;
    this.#refocus = null;
    const target = key ? this.shadowRoot?.querySelector<HTMLElement>(`[data-key="${key}"]`) : null;
    // A new control takes focus once it has drawn its own parts (a button's focus goes to the one inside it).
    if (target) {
      void Promise.resolve((target as HTMLElement & { updateComplete?: Promise<unknown> }).updateComplete).then(() => {
        if (target.isConnected) target.focus({ preventScroll: true });
      });
    }
    this.emitRendered();
  }

  #act(action: ShowcasePreviewAction): void {
    this.emit({ type: "showcase-preview", action });
  }

  /** The picture; while there is none, "Making picture…", or what failed and Try again. */
  #frame(preview: ShowcasePreviewModel) {
    if (preview.src) {
      return html`<img class="picture" src=${preview.src} alt=${preview.alt} data-marks=${preview.marks} />`;
    }
    if (!preview.failed) return html`<p class="making">${preview.busyLabel}</p>`;
    return html`<div class="failed">
      <p class="making">${preview.failedLabel}</p>
      <mc-button
        kind="primary"
        data-stop="showcase-retry"
        data-key="showcase-retry"
        .label=${preview.retryLabel}
        ?disabled=${preview.holding}
        @mc-press=${() => this.#act("retry")}
      ></mc-button>
    </div>`;
  }

  /** The switch, the hand-out buttons, Close and the status line: under the picture, or beside it. */
  #controls(preview: ShowcasePreviewModel) {
    return html`<mc-switch-row
        onpaper
        data-stop="showcase-usage"
        data-key="showcase-usage"
        title-text=${preview.usage.title}
        detail=${preview.usage.detail}
        state=${preview.usage.state}
        ?on=${preview.usage.on}
        ?unavailable=${preview.busy || preview.holding}
        .action=${"usage"}
        @mc-pressed=${(event: Event) => {
          event.stopPropagation();
          this.#act("usage");
        }}
      ></mc-switch-row>
      <div class="buttons">
        ${preview.buttons.map(
          (button) =>
            html`<mc-button
              kind="primary"
              data-stop=${`showcase-${button.id}`}
              data-key=${`showcase-${button.id}`}
              .label=${button.label}
              ?disabled=${preview.busy || preview.src === ""}
              @mc-press=${() => this.#act(button.id)}
            ></mc-button>`,
        )}
        <mc-button
          kind="secondary"
          data-stop="showcase-close"
          data-key="showcase-close"
          .label=${preview.closeLabel}
          @mc-press=${() => this.#act("close")}
        ></mc-button>
      </div>
      <!-- Always in the tree, only out of sight when empty: a live region that appears and fills in one update is
        skipped by some screen readers (VoiceOver). -->
      <p class="status" role="status" aria-live="polite" data-tone=${preview.tone} ?data-empty=${preview.status === ""}>
        ${preview.status}
      </p>`;
  }

  override render() {
    const preview = this.preview;
    if (!preview) return nothing;
    const side = this.layout === "side";
    const frame = html`<div class="frame" ?data-busy=${preview.busy}>${this.#frame(preview)}</div>`;
    return html`<mc-dialog
      tall
      .width=${side ? 4000 : 1200}
      .heading=${side ? "" : preview.heading}
      .label=${preview.heading}
      @mc-dialog-dismiss=${(event: Event) => {
        event.stopPropagation();
        this.#act("close");
      }}
      @mc-dialog-tab=${(event: Event) => event.preventDefault()}
    >
      ${
        side
          ? html`<div class="side-by-side">
              ${frame}
              <div class="side">
                <h2 class="title">${preview.heading}</h2>
                ${this.#controls(preview)}
              </div>
            </div>`
          : html`${frame}
              <div slot="footer" class="footer">${this.#controls(preview)}</div>`
      }
    </mc-dialog>`;
  }
}
