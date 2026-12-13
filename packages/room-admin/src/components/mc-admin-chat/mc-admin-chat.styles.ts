import { css } from "lit";

export const McAdminChatStyles = css`
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  ul:focus {
    outline: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 44px;
    padding: 8px 0;
  }
  li + li {
    border-top: 1px solid color-mix(in srgb, var(--mc-line-ink) 22%, transparent);
  }
  .said {
    flex: 1;
    min-width: 0;
    font-size: 15px;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  .who {
    font-size: 13px;
    opacity: 0.75;
  }
  .removed {
    font-style: italic;
    opacity: 0.75;
  }
  mc-icon-button {
    --ib-fill: var(--mc-fill-card);
    --ib-ink: var(--mc-text-ink);
    --mc-line-paper: var(--mc-line-ink);
    flex: none;
    cursor: pointer;
  }
  mc-icon-button:focus-visible {
    outline: 3px solid var(--mc-line-cost);
    outline-offset: 2px;
  }
  @media (hover: hover) {
    mc-icon-button:hover {
      --ib-fill: var(--mc-fill-ink);
      --ib-ink: var(--mc-text-paper);
    }
  }
`;
