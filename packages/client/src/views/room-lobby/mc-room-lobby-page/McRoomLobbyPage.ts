import { ThemeStyles, type McTextField } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import "../../../components/room-lobby/mc-lobby-footer/mc-lobby-footer.js";
import "../../../components/room-lobby/mc-lobby-frame/mc-lobby-frame.js";
import "../../../components/room-lobby/mc-lobby-header/mc-lobby-header.js";
import "../../../components/room-lobby/mc-lobby-host-banner/mc-lobby-host-banner.js";
import "../../../components/room-lobby/mc-lobby-tabs/mc-lobby-tabs.js";
import type { McLobbyChat } from "../../../components/room-lobby/mc-lobby-chat/McLobbyChat.js";
import type { McLobbyCompetitive } from "../../../components/room-lobby/mc-lobby-competitive/McLobbyCompetitive.js";
import type { McLobbyEpic } from "../../../components/room-lobby/mc-lobby-epic/McLobbyEpic.js";
import type { McLobbySeats } from "../../../components/room-lobby/mc-lobby-seats/McLobbySeats.js";
import type { McLobbySettings } from "../../../components/room-lobby/mc-lobby-settings/McLobbySettings.js";
import type { LobbyPageModel, LobbySeatsPanelModel } from "../../../components/room-lobby/room-lobby.types.js";
import { McRoomLobbyPageStyles } from "./mc-room-lobby-page.styles.js";

/**
 * # Room lobby
 * The page: it only composes the sections and holds no state. Header (the top bar and the code strip), then, by `model.mode`,
 * a CSS grid of the panels: **tabs** (a phone: the tab strip and the one chosen panel), **stack** (seats across the top, tabs,
 * then settings or chat), **wide** (seats left, settings over chat right), **float** (seats left, settings right, chat a
 * floating panel above a Chat pill) and **triple** (seats, settings, chat side by side); the Start footer last. Which panels
 * show is the model's: `active` picks the one a tab layout shows, `chat` and `pill` are null where there is none.
 *
 * @element mc-room-lobby-page
 * @prop model - What the page shows (`LobbyPageModel`).
 * A room server's own background (`model.background`, #1454) fills the page behind the panels once decoded; the panels keep
 * their own solid backgrounds, so what is drawn over it reads on any picture.
 *
 * @attr mode - Mirrors `model.mode` for the stylesheet.
 * @fires mc-room-lobby - every section's event, as it bubbles.
 */
export class McRoomLobbyPage extends LitElement {
  static override styles = [ThemeStyles, McRoomLobbyPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    mode: { type: String, reflect: true },
    compact: { type: Boolean, reflect: true },
    banner: { type: Boolean, reflect: true },
    still: { type: Boolean, reflect: true },
  };

  declare model: LobbyPageModel | null;
  declare mode: string;
  declare compact: boolean;
  /** A host hand-over or seat line is up (mirrors `model.hostBanner` / `seatBanner`, so the compact layout keeps a row for it). */
  declare banner: boolean;
  /** Reduced motion (mirrors `model.still`): a server's background appears with no fade. */
  declare still: boolean;

  constructor() {
    super();
    this.model = null;
    this.mode = "tabs";
    this.compact = false;
    this.banner = false;
    this.still = false;
  }

  /** The scroll region of a panel, from the section's own typed `scroller`; null while the panel is not drawn. */
  scroller(key: "seats" | "settings" | "chat"): HTMLElement | null {
    const root = this.renderRoot;
    switch (key) {
      case "seats":
        return (
          root.querySelector<McLobbySeats | McLobbyEpic | McLobbyCompetitive>(
            "mc-lobby-seats, mc-lobby-epic, mc-lobby-competitive",
          )?.scroller ?? null
        );
      case "settings":
        return root.querySelector<McLobbySettings>("mc-lobby-settings")?.scroller ?? null;
      case "chat":
        return root.querySelector<McLobbyChat>("mc-lobby-chat")?.scroller ?? null;
    }
  }

  /** The chat's text field while the chat panel shows, from the chat section's own `compose`. */
  chatField(): McTextField | null {
    return this.renderRoot.querySelector<McLobbyChat>("mc-lobby-chat")?.compose?.field ?? null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("model") && this.model) {
      this.mode = this.model.mode;
      this.compact = this.model.compact;
      this.banner = Boolean(this.model.hostBanner) || Boolean(this.model.seatBanner);
      this.still = this.model.still === true;
    }
    const art = this.model?.backdrop;
    if (art) this.style.setProperty("--lobby-backdrop", `url("${art}")`);
    else this.style.removeProperty("--lobby-backdrop");
    this.#followBackground(this.model?.background ?? null);
  }

  #wanted: string | null = null;

  /** A room server's own background (#1454) shows once it has decoded, so it never half-draws and nothing moves under it. */
  #followBackground(url: string | null): void {
    if (url === this.#wanted) return;
    this.#wanted = url;
    if (url === null) {
      this.style.removeProperty("--lobby-server-background");
      this.toggleAttribute("branded", false);
      return;
    }
    const picture = new Image();
    picture.src = url;
    picture.decode().then(
      () => {
        if (this.#wanted !== url) return;
        this.style.setProperty("--lobby-server-background", `url("${url}")`);
        this.toggleAttribute("branded", true);
      },
      () => undefined,
    );
  }

  #seats(panel: LobbySeatsPanelModel) {
    switch (panel.kind) {
      case "seats":
        return html`<mc-lobby-seats .model=${panel}></mc-lobby-seats>`;
      case "epic":
        return html`<mc-lobby-epic .model=${panel}></mc-lobby-epic>`;
      case "competitive":
        return html`<mc-lobby-competitive .model=${panel}></mc-lobby-competitive>`;
    }
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const tabbed = m.mode === "tabs" || m.mode === "stack";
    // A tab layout shows one panel at a time (the stacked one always shows seats above its tabs).
    const showSeats = m.mode === "stack" || !tabbed || m.active === "seats";
    const showSettings = !tabbed || m.active === "settings" || (m.mode === "stack" && m.active !== "chat");
    // Settings and chat draw their own titles; Epic and Competitive leave theirs to the frame.
    const seatsTitle = m.seats.kind === "seats" ? "" : (m.seats.title ?? "");
    return html`
      <div class="backdrop"></div>
      <div class="server-background"></div>
      <div class="header">
        <mc-lobby-header ?compact=${m.phone} .model=${m.header}></mc-lobby-header>
        ${m.hostBanner ? html`<mc-lobby-host-banner class="host" .model=${m.hostBanner}></mc-lobby-host-banner>` : nothing}
        ${m.seatBanner ? html`<mc-lobby-seat-banner class="host" .model=${m.seatBanner}></mc-lobby-seat-banner>` : nothing}
      </div>
      ${m.tabs ? html`<mc-lobby-tabs class="tabs" .model=${m.tabs}></mc-lobby-tabs>` : nothing}
      ${
        showSeats
          ? m.seats.kind === "seats"
            ? html`<div class="seats">${this.#seats(m.seats)}</div>`
            : html`<mc-lobby-frame class="seats" heading=${seatsTitle}>${this.#seats(m.seats)}</mc-lobby-frame>`
          : nothing
      }
      ${showSettings ? html`<div class="settings"><mc-lobby-settings .model=${m.settings}></mc-lobby-settings></div>` : nothing}
      ${m.chat ? html`<div class="chat"><mc-lobby-chat .model=${m.chat}></mc-lobby-chat></div>` : nothing}
      ${m.pill ? html`<mc-lobby-chat-pill class="pill" .model=${m.pill}></mc-lobby-chat-pill>` : nothing}
      <mc-lobby-footer class="footer" .model=${m.footer}></mc-lobby-footer>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-room-lobby-page": McRoomLobbyPage;
  }
}
