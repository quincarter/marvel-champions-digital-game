import { css } from "lit";

export const McCampaignStatusStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    padding: var(--campaign-status-padding, 24px 22px);
  }
  .message {
    margin: 0;
  }
  .message.label {
    opacity: 0.6;
  }
  .buttons {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
`;
