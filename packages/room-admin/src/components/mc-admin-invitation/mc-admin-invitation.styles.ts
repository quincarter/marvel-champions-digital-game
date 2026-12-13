import { css } from "lit";

export const McAdminInvitationStyles = css`
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.45;
  }
  .note {
    margin-bottom: 12px;
    font-weight: 700;
  }
  pre {
    margin: 0;
    padding: 12px;
    background: var(--mc-fill-parchment);
    border: 1px solid var(--mc-line-ink);
    font-family: var(--mc-font-mono);
    font-size: 13px;
    line-height: 1.6;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    user-select: all;
  }
  .copy {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 12px;
  }
  mc-button {
    --mc-button-size: 13px;
    height: 44px;
  }
`;
