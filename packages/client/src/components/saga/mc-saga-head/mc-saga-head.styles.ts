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
    font-size: 44px;
    line-height: 0.92;
    text-transform: none;
    overflow-wrap: anywhere;
  }
  :host([compact]) .name {
    font-size: 28px;
  }
`;
