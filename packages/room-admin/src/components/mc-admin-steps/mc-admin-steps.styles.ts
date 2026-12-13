import { css } from "lit";

export const McAdminStepsStyles = css`
  ol {
    display: grid;
    grid-auto-columns: minmax(min-content, 1fr);
    grid-auto-flow: column;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    padding-top: 6px;
    border-top: 6px solid color-mix(in srgb, var(--mc-line-ink) 25%, transparent);
    font-size: 13px;
    line-height: 1.3;
    overflow-wrap: break-word;
  }
  li[data-reached] {
    border-color: var(--mc-line-red);
  }
  li[aria-current] {
    font-weight: 800;
  }
  @media (max-width: 440px) {
    li {
      font-size: 12px;
    }
  }
`;
