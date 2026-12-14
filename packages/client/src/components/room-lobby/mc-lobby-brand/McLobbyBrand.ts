import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../mc-lobby-button/mc-lobby-button.js";
import { LOBBY_FEATURE } from "../room-lobby.feature.js";
import type { LobbyEvent } from "../room-lobby.types.js";
import type { LobbyBrandingModel } from "./mc-lobby-brand.types.js";
import { McLobbyBrandStyles } from "./mc-lobby-brand.styles.js";

/**
 * # Lobby brand
 * A self-hosted room server's own mark in the lobby header (#1454): its logo in a square tile, its name in the display
 * font, and the button that hides them (or brings them back). The logo is decorative beside the name, so it has no alt
 * text. It shows once it has loaded, in a tile that is already its full size, so nothing moves; a picture that fails to
 * load leaves no tile.
 *
 * @element mc-lobby-brand
 * @prop model - What it shows (`LobbyBrandingModel`).
 * @fires mc-room-lobby - `{ type: "setting", key }` from the button.
 * @cssprop --mc-lobby-logo-size - The logo tile's side (72px).
 * @cssprop --mc-lobby-name-size - The name's font size (24px).
 * @cssprop --mc-lobby-name-lines - How many lines the name takes before it is clipped (2).
 * @cssprop --mc-lobby-name-grow - 1 to push the button to the far edge (0).
 */
export class McLobbyBrand extends LitElement {
  static override styles = [ThemeStyles, McLobbyBrandStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    ready: { state: true },
    broken: { state: true },
  };

  declare model: LobbyBrandingModel | null;
  declare ready: boolean;
  declare broken: boolean;

  constructor() {
    super();
    this.model = null;
    this.ready = false;
    this.broken = false;
    new FeatureRelay<LobbyEvent>(this, LOBBY_FEATURE);
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    // Another picture is a new load.
    if (changed.has("model") && changed.get("model")?.logo !== this.model?.logo) {
      this.ready = false;
      this.broken = false;
    }
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`${
      m.logo && !this.broken
        ? html`<span class="tile"
            ><img
              class="logo"
              src=${m.logo}
              alt=""
              decoding="async"
              ?data-ready=${this.ready}
              ?data-still=${m.still}
              @load=${() => (this.ready = true)}
              @error=${() => (this.broken = true)}
          /></span>`
        : nothing
    }
    ${m.name ? html`<span class="name" title=${m.name}>${m.name}</span>` : nothing}
    ${
      m.toggle
        ? html`<mc-lobby-button class=${m.name ? "toggle" : "toggle alone"} .model=${m.toggle}></mc-lobby-button>`
        : nothing
    }`;
  }
}
