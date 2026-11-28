import { css } from "lit";

export const McConfirmPromptStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .sentence {
    margin: 0;
    font-size: 16px;
    line-height: 1.45;
    white-space: pre-line;
    opacity: 0.9;
  }
  .buttons {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: 12px;
    height: 48px;
  }
`;
