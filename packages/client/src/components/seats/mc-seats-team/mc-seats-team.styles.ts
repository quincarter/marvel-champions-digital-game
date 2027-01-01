import { css } from "lit";

export const McSeatsTeamStyles = css`
  :host {
    display: block;
    min-width: 0;
    --avatar: 44px;
  }
  :host([compact]) {
    --avatar: 32px;
  }
  .bubble {
    appearance: none;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    min-height: 56px;
    margin: 0;
    padding: 6px 14px 6px 8px;
    text-align: left;
    background: var(--mc-fill-card);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
    border-radius: 36px;
    font-family: var(--mc-font-body);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .bubble[data-open="true"] {
    border-color: var(--mc-line-red);
  }
  .bubble:focus-visible:not([data-route-ring]) {
    outline: 3px solid var(--mc-line-red);
    outline-offset: 2px;
  }
  .avatars {
    flex: none;
    display: flex;
    gap: 8px;
  }
  /* Two lines: the status first, which wraps and never truncates, then the heroes, which truncate on their own. */
  .summary {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
    font-weight: 800;
    letter-spacing: 0.8px;
    text-transform: uppercase;
  }
  .status {
    font-size: 13px;
    line-height: 1.2;
    color: var(--mc-text-red);
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .heroes {
    font-size: 13px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .deck {
    font-weight: 700;
    font-size: var(--mc-small-11);
    letter-spacing: 0;
    line-height: 1.3;
    text-transform: none;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .action {
    flex: none;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1px;
    text-transform: uppercase;
    color: var(--mc-text-red);
  }
  /*
   * The narrow layouts: smaller avatars on their own row with the summary under them and the action beside it, so a long
   * status or four long names keep their room; where all of it fits (a phone held sideways) it stays one row.
   */
  :host([compact]) .bubble {
    flex-wrap: wrap;
    gap: 4px 8px;
    min-height: 48px;
    padding: 4px 12px 4px 6px;
    border-radius: 24px;
  }
  :host([compact]) .avatars {
    gap: 4px;
  }
  :host([compact]) .summary {
    flex: 1 1 200px;
  }
  :host([compact]) .status,
  :host([compact]) .heroes {
    font-size: 12px;
    letter-spacing: 0.4px;
  }
`;
