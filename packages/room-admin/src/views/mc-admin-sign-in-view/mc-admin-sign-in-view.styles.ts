import { css } from "lit";

export const McAdminSignInViewStyles = css`
  .lost {
    margin-top: 20px;
    padding-top: 20px;
    border-top: 2px solid var(--mc-line-ink);
    font-size: 14px;
    line-height: 1.45;
  }
  h2 {
    margin: 0;
    font-size: inherit;
  }
  p {
    margin: 4px 0 0;
  }
  h3 {
    margin: 12px 0 4px;
    font-size: 13px;
  }
  p + code {
    margin-top: 4px;
  }
  code {
    display: block;
    padding: 12px;
    background: var(--mc-fill-parchment);
    border: 1px solid var(--mc-line-ink);
    font-family: var(--mc-font-mono);
    font-size: 13px;
    overflow-wrap: anywhere;
    user-select: all;
  }
`;
