import { css } from "lit";

export const McLobbyCampaignStyles = css`
  :host {
    display: block;
    color: var(--mc-text-ink);
  }
  .banner {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 12px;
    background: var(--mc-fill-paper);
    border: 3px solid var(--mc-line-ink);
    box-shadow: 4px 4px 0 var(--mc-fill-ink);
  }
  .heading {
    font-family: var(--mc-font-body);
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--mc-text-red);
  }
  .name {
    font-family: var(--mc-font-display);
    font-size: 24px;
    letter-spacing: 1px;
    text-transform: uppercase;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .issue,
  .heroes,
  .holding,
  .note {
    margin: 0;
    font-family: var(--mc-font-body);
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  .issue,
  .holding,
  .note {
    font-weight: 800;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 4px;
  }
  .buttons mc-lobby-button {
    flex: 1 1 160px;
  }
`;
