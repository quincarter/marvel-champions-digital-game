import { css } from "lit";

export const McCampaignPipsStyles = css`
  :host {
    display: block;
    /* A paper-light that dark mode leaves alone: the pips sit on an ink panel that is dark in both modes. */
    --pip-light: #f4efe4;
    --pip-height: 7px;
  }
  .strip {
    display: flex;
    gap: 5px;
    height: calc(var(--pip-height) + 4px);
    align-items: center;
  }
  .pip {
    flex: 1 1 0;
    min-width: 0;
    height: var(--pip-height);
    box-sizing: border-box;
  }
  .pip[data-state="done"] {
    background: var(--pip-light);
  }
  .pip[data-state="current"] {
    background: var(--mc-fill-red);
    box-shadow: 0 0 0 2px var(--pip-light);
  }
  .pip[data-state="empty"] {
    border: 2px solid color-mix(in srgb, var(--pip-light) 35%, transparent);
  }
`;
