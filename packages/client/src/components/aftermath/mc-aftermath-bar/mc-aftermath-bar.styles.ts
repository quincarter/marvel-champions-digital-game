import { css } from "lit";

export const McAftermathBarStyles = css`
  :host {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 24px;
    height: var(--action-height, 88px);
    padding: 0 16px;
    background: var(--mc-fill-ink);
    border-top: 1px solid color-mix(in srgb, var(--mc-text-paper) 30%, transparent);
  }
  .note {
    flex: 1 0 140px;
    min-width: 0;
    margin: 0;
    opacity: 0.7;
  }
  .cta {
    flex: 0 1 425px;
    min-width: 200px;
    height: 52px;
    --mc-button-size: 16px;
    animation: var(--mc-enter-cta, none);
  }
  :host([phone]) {
    padding: 0 12px;
  }
  :host([phone]) .cta {
    flex: 1 1 0;
    min-width: 0;
  }
  :host([phone]) .note {
    display: none;
  }
`;
