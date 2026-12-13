import { css } from "lit";

export const McRoomServerDialogStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .body {
    margin: 0 0 12px;
    font-size: 15px;
    line-height: 1.4;
    opacity: 0.9;
  }
  .choices {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    height: 48px;
    margin-bottom: 12px;
  }
  mc-text-field {
    height: 52px;
  }
  .address {
    margin: 0;
    font-size: 17px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }
  .check {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    height: 48px;
    margin-top: 12px;
  }
  .note {
    margin: 10px 0 0;
    font-size: 15px;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .note[data-tone="error"] {
    font-weight: 700;
  }
  .note[data-tone="warn"] {
    font-weight: 700;
    font-style: italic;
  }
  .password {
    display: grid;
    gap: 6px;
    margin-top: 12px;
    font-size: 15px;
    font-weight: 700;
  }
  .need {
    margin-top: 12px;
  }
  .need h3 {
    margin: 0 0 4px;
    font-size: 14px;
    font-weight: 700;
  }
  .need p {
    margin: 0 0 8px;
    font-size: 15px;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .actions {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }
  .actions mc-popup-button {
    min-height: 44px;
  }
  .privacy {
    margin: 12px 0 0;
    font-size: 13px;
    line-height: 1.35;
    opacity: 0.7;
    overflow-wrap: anywhere;
  }
  .buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    height: 48px;
  }
`;
