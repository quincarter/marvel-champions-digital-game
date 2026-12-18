import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { DeckCheckElement } from "../shared/DeckCheckElement.js";
import { McShowcasePreviewStyles } from "./mc-showcase-preview.styles.js";
import type {
  McShowcasePreviewProps,
  ShowcasePreviewAction,
  ShowcasePreviewModel,
} from "./mc-showcase-preview.types.js";

/**
 * # Showcase preview
 * The deck picture (#1556), shown before it leaves the game: the picture whole, the "Show usage" switch, and the
 * hand-out buttons (Save and Copy on a computer, Share on a phone), with Close. A shared `mc-dialog`: its scrim takes
 * every press, a tap on it (or a swipe down from the grab handle) closes the preview, and the dialog owns the modal's
 * role, focus entry and restore. Deck check's focus route keeps Tab; each control is a focus stop
 * (`showcase-usage`, `showcase-save`, `showcase-copy`, `showcase-share`, `showcase-close`).
 *
 * @element mc-showcase-preview
 * @fires mc-deck-check - `{ type: "showcase-preview", action }`.
 */
export class McShowcasePreview extends DeckCheckElement implements McShowcasePreviewProps {
  static override styles = [ThemeStyles, McShowcasePreviewStyles];

  static override properties: PropertyDeclarations = {
    preview: { attribute: false },
  };

  declare preview: ShowcasePreviewModel | null;

  constructor() {
    super();
    this.preview = null;
  }

  protected override updated(): void {
    super.updated();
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

  override render() {
    const preview = this.preview;
    if (!preview) return nothing;
    return html`<mc-dialog
      tall
      .width=${1200}
      .heading=${preview.heading}
      @mc-dialog-dismiss=${(event: Event) => {
        event.stopPropagation();
        this.#act("close");
      }}
      @mc-dialog-tab=${(event: Event) => event.preventDefault()}
    >
      <div class="frame" ?data-busy=${preview.busy}>${this.#frame(preview)}</div>
      <div slot="footer" class="footer">
        <mc-switch-row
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
        <p
          class="status"
          role="status"
          aria-live="polite"
          data-tone=${preview.tone}
          ?data-empty=${preview.status === ""}
        >
          ${preview.status}
        </p>
      </div>
    </mc-dialog>`;
  }
}
