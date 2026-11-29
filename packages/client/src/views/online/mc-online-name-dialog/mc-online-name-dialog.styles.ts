import { css } from "lit";

export const McOnlineNameDialogStyles = css`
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
  mc-text-field {
    height: 52px;
  }
  .problem {
    margin: 10px 0 0;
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
