import { css } from "lit";

export const McPopupButtonStyles = css`
  :host {
    display: block;
    position: relative;
    min-width: 0;
    height: 100%;
  }
  mc-button {
    height: 100%;
    --mc-button-size: var(--popup-button-size, 12px);
  }
`;
