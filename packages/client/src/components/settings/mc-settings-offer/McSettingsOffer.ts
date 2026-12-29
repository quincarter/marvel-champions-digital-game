import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { PartDownloadOffer } from "../../../view/part-download-offer.js";
import { SETTINGS_EVENT, type SettingsEventDetail } from "../settings.types.js";
import { McSettingsOfferStyles } from "./mc-settings-offer.styles.js";

/**
 * # Settings offer
 * The download a choice needs, under its row: a line saying what it is, a notice, then either Download (and Wait for
 * Wi-Fi on mobile data), and the progress of the download under way above a disabled Download: it stays, so the focus of
 * the player who pressed it does too. A Download that cannot be pressed now says why.
 * Stops `row:<rowId>:download` and `row:<rowId>:download-wifi`.
 *
 * @element mc-settings-offer
 * @prop rowId - The id of the choice row it hangs under.
 * @prop offer - `PartDownloadOffer`.
 * @fires mc-settings - `{ type: "press", key }` for `<rowId>:download` and `<rowId>:download-wifi`.
 */
export class McSettingsOffer extends LitElement {
  static override styles = McSettingsOfferStyles;

  static override properties: PropertyDeclarations = {
    rowId: { attribute: false },
    offer: { attribute: false },
  };

  declare rowId: string;
  declare offer: PartDownloadOffer | null;

  constructor() {
    super();
    this.rowId = "";
    this.offer = null;
  }

  protected override updated(): void {
    this.style.setProperty("--mc-offer-done", `${(this.#share() * 100).toFixed(1)}%`);
  }

  #share(): number {
    return Math.min(1, Math.max(0, this.offer?.progress?.fraction ?? 0));
  }

  #press(key: string) {
    return (event: Event): void => {
      event.stopPropagation();
      // Wait for Wi-Fi goes once the download starts: the focus moves to the button that stays.
      if (key.endsWith(":download-wifi"))
        this.renderRoot.querySelector<HTMLElement>(`[data-stop="row:${this.rowId}:download"]`)?.focus();
      const detail: SettingsEventDetail = { type: "press", key };
      this.dispatchEvent(
        new CustomEvent<SettingsEventDetail>(SETTINGS_EVENT, { detail, bubbles: true, composed: true }),
      );
    };
  }

  #button(action: "download" | "download-wifi", kind: "primary" | "secondary", label: string, disabled: boolean) {
    const key = `${this.rowId}:${action}`;
    return html`<mc-hint-button
      kind=${kind}
      data-stop=${`row:${key}`}
      .label=${label}
      ?disabled=${disabled}
      @mc-press=${this.#press(key)}
    ></mc-hint-button>`;
  }

  override render() {
    const offer = this.offer;
    if (!offer) return nothing;
    const { download, wifi, progress } = offer;
    return html`<span class="text">${offer.text}</span>
      ${offer.notice ? html`<div class="notice" role="status">${offer.notice}</div>` : nothing}
      ${
        progress
          ? html`<div
                class="bar"
                role="progressbar"
                aria-label=${offer.text}
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow=${Math.round(this.#share() * 100)}
                aria-valuetext=${progress.line}
              >
                <div class="fill"></div>
              </div>
              <span class="line">${progress.line}</span>`
          : nothing
      }
      <div class="buttons">
        ${download ? this.#button("download", "primary", download.label, download.disabled !== undefined) : nothing}
        ${wifi ? this.#button("download-wifi", "secondary", wifi.label, false) : nothing}
      </div>
      ${download?.disabled && !progress ? html`<span class="reason">${download.disabled}</span>` : nothing}`;
  }
}
