import { css } from "lit";
import { ScrollerStyles } from "@mc/ui";

export const McModSettingsSheetStyles = [
  ScrollerStyles,
  css`
    :host {
      position: absolute;
      inset: 0;
      z-index: 5;
      display: block;
    }
    /* The dimmed store behind: it takes every press, so nothing under the sheet is touched. */
    .backdrop {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px 24px;
      background: color-mix(in srgb, var(--mc-fill-void) 78%, transparent);
    }
    .panel {
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: 720px;
      max-height: 100%;
      min-height: 0;
      background: var(--mc-fill-ink);
      outline: 3px solid var(--mc-line-paper);
      outline-offset: -3px;
      color: var(--mc-text-paper);
    }
    .head {
      flex: none;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
    }
    .title {
      flex: 1;
      min-width: 0;
    }
    .kicker {
      font-weight: 800;
      font-size: var(--mc-small-10, 10px);
      letter-spacing: 1.2px;
      text-transform: uppercase;
      opacity: 0.8;
    }
    h2 {
      margin: 2px 0 0;
      font-size: 20px;
      line-height: 1.2;
      overflow-wrap: anywhere;
    }
    mc-button {
      flex: none;
      width: 120px;
      height: 44px;
    }
    .scroller {
      flex: 1 1 auto;
      min-height: 0;
      box-sizing: border-box;
      padding: 4px 16px 16px;
    }
    mc-settings-list {
      --settings-gap: 14px;
      --segments-width: 440px;
    }
    :host([size="phone"]) .backdrop {
      padding: 8px;
    }
    :host([size="phone"]) .head {
      padding: 10px 12px;
    }
    :host([size="phone"]) .scroller {
      padding: 4px 12px 12px;
    }
    :host([size="phone"]) mc-settings-list {
      --segments-width: 100%;
    }
  `,
];
