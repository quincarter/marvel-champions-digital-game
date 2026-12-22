import { css } from "lit";
import { LobbyResponsiveStyles } from "../responsive.styles.js";

/**
 * One grid per mode. Rows and columns are the old layout's shares (seats 42% of a stacked body, 52% / 48% columns on a wide
 * screen, 36 / rest / 26 on an ultrawide); every panel scrolls inside its own frame, so a long list never grows the page.
 */
export const McRoomLobbyPageStyles = [
  LobbyResponsiveStyles,
  css`
    :host {
      position: relative;
      display: grid;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background-color: var(--mc-fill-paper);
      color: var(--mc-text-ink);
      gap: 12px;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto minmax(0, 1fr) auto;
      grid-template-areas: "header" "tabs" "seats" "footer";
    }
    /* The session's title picture under a 72% wash of the page colour (as Play online has it), behind every panel. */
    :host {
      isolation: isolate;
    }
    .backdrop {
      position: absolute;
      inset: 0;
      z-index: -1;
      background: var(--lobby-backdrop, none) 50% 35% / cover no-repeat;
    }
    .backdrop::after {
      content: "";
      position: absolute;
      inset: 0;
      background: color-mix(in srgb, var(--mc-fill-paper) 72%, transparent);
    }
    /* A room server's own background (#1454): over the title picture, under every panel, once it has decoded. */
    .server-background {
      position: absolute;
      inset: 0;
      z-index: -1;
      background: var(--lobby-server-background, none) 50% 50% / cover no-repeat;
      opacity: 0;
      transition: opacity 0.3s ease-out;
    }
    :host([branded]) .server-background {
      opacity: 1;
    }
    :host([still]) .server-background {
      transition: none;
    }
    @media (prefers-reduced-motion: reduce) {
      .server-background {
        transition: none;
      }
    }
    .header {
      grid-area: header;
    }
    .host {
      margin: 0 16px 8px;
    }
    .tabs {
      grid-area: tabs;
      margin: 0 16px;
    }
    .seats,
    .settings,
    .chat {
      margin: 0 16px;
    }
    .seats {
      grid-area: seats;
    }
    .settings {
      grid-area: seats;
    }
    .chat {
      grid-area: seats;
    }
    .footer {
      grid-area: footer;
    }
    .pill {
      display: none;
    }
    /* A panel fills its grid cell and scrolls inside (the sections' own lists), so a long list never grows the page. */
    div.seats,
    div.settings,
    div.chat {
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
    }
    div.seats > *,
    div.settings > *,
    div.chat > * {
      flex: 1;
      min-height: 0;
    }

    /* tabs: the one chosen panel fills the body (the model leaves the others out). */
    @container mc-screen (max-height: 480px) {
      /* A phone held sideways: the panel gets what the gaps can spare. */
      :host([mode="tabs"]) {
        gap: 6px;
      }
    }

    /* stack: seats across the top, the tab strip, then settings or chat. */
    :host([mode="stack"]) {
      grid-template-rows: auto minmax(0, 0.42fr) auto minmax(0, 0.58fr) auto;
      grid-template-areas: "header" "seats" "tabs" "lower" "footer";
    }
    :host([mode="stack"]) .tabs {
      margin: 0 24px;
    }
    :host([mode="stack"]) .seats,
    :host([mode="stack"]) .settings,
    :host([mode="stack"]) .chat {
      margin: 0 24px;
    }
    :host([mode="stack"]) .settings,
    :host([mode="stack"]) .chat {
      grid-area: lower;
    }

    /* wide: seats left, settings over chat right. */
    :host([mode="wide"]),
    :host([mode="float"]) {
      grid-template-columns: minmax(0, 52fr) minmax(0, 48fr);
      grid-template-rows: auto minmax(0, 1fr) minmax(0, 1fr) auto;
      grid-template-areas: "header header" "seats settings" "seats chat" "footer footer";
      column-gap: 12px;
    }
    :host([mode="wide"]) .seats,
    :host([mode="float"]) .seats {
      margin: 0 0 0 24px;
    }
    :host([mode="wide"]) .settings,
    :host([mode="wide"]) .chat,
    :host([mode="float"]) .settings {
      margin: 0 24px 0 0;
    }
    :host([mode="wide"]) .settings {
      grid-area: settings;
    }
    :host([mode="wide"]) .chat {
      grid-area: chat;
    }

    /* float: settings take the whole right column; chat floats over its bottom-right corner behind a pill. */
    :host([mode="float"]) .settings {
      grid-area: auto;
      grid-column: 2;
      grid-row: 2 / 4;
      /* Room under the panel for the Chat pill, so it never sits over the last row of settings. */
      margin-bottom: 56px;
    }
    :host([mode="float"]) .chat {
      grid-area: auto;
      grid-column: 2;
      grid-row: 2 / 4;
      align-self: end;
      justify-self: end;
      width: min(400px, 100%);
      height: min(520px, 100%);
      overflow: visible;
      margin: 0 24px 0 0;
      z-index: 3;
    }
    :host([mode="float"]) .pill {
      display: block;
      grid-column: 2;
      grid-row: 2 / 4;
      align-self: end;
      justify-self: end;
      width: 132px;
      margin: 0 24px 0 0;
      z-index: 3;
    }

    /* triple: seats, settings and chat side by side. */
    :host([mode="triple"]) {
      grid-template-columns: minmax(0, 36fr) minmax(0, 38fr) minmax(0, 26fr);
      grid-template-rows: auto minmax(0, 1fr) auto;
      grid-template-areas: "header header header" "seats settings chat" "footer footer footer";
    }
    :host([mode="triple"]) .seats {
      margin: 0 0 0 24px;
    }
    :host([mode="triple"]) .settings {
      margin: 0;
      grid-area: settings;
    }
    :host([mode="triple"]) .chat {
      margin: 0 24px 0 0;
      grid-area: chat;
    }

    /* The keyboard is up over a narrow layout's Chat tab: the tab strip and the chat take everything. */
    :host([compact]) {
      /* The header is gone, so the dark mode tab that hangs from the top centre would sit on the tab strip: clear it. */
      padding-top: 26px;
      grid-template-rows: auto minmax(0, 1fr);
      grid-template-areas: "tabs" "seats";
    }
    :host([compact]) .footer,
    :host([compact]) .header mc-lobby-header {
      display: none;
    }
    /* A hand-over line stays up over the chat (an offer has a deadline): its own row above the tab strip. */
    :host([compact]:not([banner])) .header {
      display: none;
    }
    :host([compact][banner]) {
      grid-template-rows: auto auto minmax(0, 1fr);
      grid-template-areas: "header" "tabs" "seats";
    }
    :host([compact]) .chat {
      grid-area: seats;
    }
  `,
];
