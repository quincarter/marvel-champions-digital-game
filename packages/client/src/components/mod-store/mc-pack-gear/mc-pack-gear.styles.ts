import { css } from "lit";

export const McPackGearStyles = css`
  :host {
    --gear-fill: var(--mc-fill-ink);
    --gear-ink: var(--mc-text-paper);
    display: block;
    flex: none;
    width: 44px;
    height: 44px;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .box {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--gear-fill);
    color: var(--gear-ink);
    outline: 2px solid var(--mc-line-paper);
    outline-offset: -2px;
  }
  svg {
    width: 24px;
    height: 24px;
    overflow: visible;
  }
  @media (hover: hover) {
    :host(:hover) {
      --gear-fill: var(--mc-fill-paper);
      --gear-ink: var(--mc-text-ink);
    }
  }
`;
