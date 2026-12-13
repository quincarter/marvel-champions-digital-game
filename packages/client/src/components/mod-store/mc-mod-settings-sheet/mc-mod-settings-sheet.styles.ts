import { css } from "lit";

export const McModSettingsSheetStyles = [
  css`
    :host {
      position: absolute;
      inset: 0;
      z-index: 5;
      display: block;
    }
    .head {
      display: flex;
      align-items: center;
      gap: 12px;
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
    mc-settings-list {
      --settings-gap: 14px;
      --segments-width: 440px;
    }
    :host([size="phone"]) mc-settings-list {
      --segments-width: 100%;
    }
  `,
];
