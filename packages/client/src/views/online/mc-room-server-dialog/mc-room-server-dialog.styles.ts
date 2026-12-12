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
  .buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    height: 48px;
  }
`;
