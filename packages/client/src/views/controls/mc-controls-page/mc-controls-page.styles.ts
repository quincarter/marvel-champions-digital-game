import { css } from "lit";

/** Controls' own part of the shared shell: the tab rail and status on one line, then a column at most 860px wide that scrolls. */
export const McControlsPageStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  mc-settings-shell {
    --shell-column: 860px;
    --shell-gap: 18px;
    --shell-pad-top: 8px;
  }
  :host([phone]) mc-settings-shell {
    --shell-gutter: 16px;
  }
  .tabs {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
    width: 100%;
    max-width: calc(860px + var(--gutter, 24px) * 2);
    margin: 0 auto;
    padding: 12px var(--gutter, 24px) 4px;
    --gutter: 24px;
  }
  :host([phone]) .tabs {
    --gutter: 16px;
  }
  mc-tab-rail {
    flex: 1 1 260px;
    max-width: 360px;
    height: 44px;
  }
  mc-controls-status {
    flex: 1 1 200px;
  }
  .footer {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 12px;
  }
  .footer mc-button {
    width: 200px;
    height: 44px;
  }
`;
