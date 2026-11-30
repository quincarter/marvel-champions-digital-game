import { css } from "lit";

export const McSagaCtaStyles = css`
  :host {
    display: block;
    height: var(--saga-cta-height, 58px);
    min-width: 0;
  }
  mc-hint-button {
    width: 100%;
    height: 100%;
  }
`;
