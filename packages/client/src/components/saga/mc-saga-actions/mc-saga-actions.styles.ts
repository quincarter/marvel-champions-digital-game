import { css } from "lit";

export const McSagaActionsStyles = css`
  :host {
    display: flex;
    gap: 8px;
    min-width: 0;
    --mc-button-size: 19px;
  }
  mc-button {
    flex: 1 1 0;
    min-width: 0;
    height: 48px;
  }
  :host([compact]) {
    --mc-button-size: 15px;
  }
  :host([compact]) mc-button {
    height: 40px;
  }
`;
