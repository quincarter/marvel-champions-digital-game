import { css } from "lit";

export const McSagaHeadStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 9px;
    min-width: 0;
    color: var(--mc-text-paper);
  }
  .line {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1px;
    line-height: 1.2;
  }
  .status {
    color: var(--mc-text-caution);
    min-width: 0;
  }
  .right {
    opacity: 0.5;
    text-align: right;
  }
  .name {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 44px;
    line-height: 0.92;
    letter-spacing: 1px;
    overflow-wrap: anywhere;
  }
  :host([compact]) .name {
    font-size: 28px;
  }
`;
