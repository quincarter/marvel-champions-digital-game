import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { type LobbyEvent } from "../room-lobby.types.js";
import { LOBBY_FEATURE } from "../room-lobby.feature.js";
import { lobbyButtons } from "../lobby-button-row.js";
import { McLobbyHostBannerStyles } from "./mc-lobby-host-banner.styles.js";
import { secondsUntil, type LobbyHostBannerModel } from "./mc-lobby-host-banner.types.js";

/** How often the countdown looks at the clock. */
const TICK_MS = 500;

/**
 * # Lobby host banner
 * The hand-over line every device in a room reads (#884): "The host left." with a countdown to when claims open and then the
 * "Host this game" button (when this device may claim), "Handing over...", the offer prompt ("Take over hosting?" with a
 * Decline; accepting is automatic once the game is ready) and, for a few seconds after a change, "Ana is hosting now." Words
 * arrive translated; `claimsFrom` is a time on this device's own clock (`Date.now()`), and the element keeps its own tick so
 * the count and the button come and go without the scene redrawing.
 *
 * @element mc-lobby-host-banner
 * @prop model - The banner (`LobbyHostBannerModel`); null draws nothing.
 * @attr kind - Mirrors `model.kind` for the stylesheet.
 * @fires mc-room-lobby - `{ type: "setting", key }` from the Host this game / Decline buttons.
 */
export class McLobbyHostBanner extends LitElement {
  static override styles = [McLobbyHostBannerStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    kind: { type: String, reflect: true },
    _now: { state: true },
  };

  declare model: LobbyHostBannerModel | null;
  declare kind: string;
  declare _now: number;
  #timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    super();
    this.model = null;
    this.kind = "";
    this._now = Date.now();
    new FeatureRelay<LobbyEvent>(this, LOBBY_FEATURE);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._now = Date.now();
  }

  override disconnectedCallback(): void {
    this.#stop();
    super.disconnectedCallback();
  }

  #stop(): void {
    if (this.#timer !== null) clearInterval(this.#timer);
    this.#timer = null;
  }

  protected override willUpdate(): void {
    this.kind = this.model?.kind ?? "";
    this.hidden = this.model === null;
    const waiting = this.model?.claimsFrom != null && this.isConnected && this._now < this.model.claimsFrom;
    if (waiting && this.#timer === null) {
      this._now = Date.now();
      this.#timer = setInterval(() => {
        this._now = Date.now();
      }, TICK_MS);
    } else if (!waiting) this.#stop();
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const seconds = secondsUntil(m.claimsFrom, this._now);
    const counting = seconds !== null && seconds > 0;
    const claimOpen = m.claimsFrom !== null && !counting;
    return html`<section class="banner" role="status" aria-label=${m.heading}>
      <p class="heading">${m.heading}</p>
      ${m.detail ? html`<p class="detail">${m.detail}</p>` : nothing}
      ${counting ? html`<p class="detail countdown">${m.countdown.replace("{seconds}", String(seconds))}</p>` : nothing}
      ${
        m.reasons.length > 0
          ? html`<ul class="reasons">
              ${m.reasons.map((line) => html`<li>${line}</li>`)}
            </ul>`
          : nothing
      }
      ${
        (claimOpen && m.claim) || m.decline
          ? html`<div class="buttons">
              ${lobbyButtons([...(claimOpen && m.claim ? [m.claim] : []), ...(m.decline ? [m.decline] : [])])}
            </div>`
          : nothing
      }
    </section>`;
  }
}
