import { css } from "lit";

export const McModMoreLinksStyles = css`
  :host {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
  }
  .caption {
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1.1px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  mc-button {
    flex: none;
    min-height: 44px;
    --mc-button-size: 12px;
  }
`;
