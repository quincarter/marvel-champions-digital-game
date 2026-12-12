import { css } from "lit";

export const McAdminNavStyles = css`
  nav {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  a {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding: 0 12px;
    color: var(--mc-text-paper);
    font-size: 15px;
    font-weight: 700;
    text-decoration: none;
  }
  a[aria-current] {
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
  }
  a:focus-visible {
    outline: 3px solid var(--mc-line-paper);
    outline-offset: -5px;
  }
  a[aria-current]:focus-visible {
    outline-color: var(--mc-line-ink-on-hue);
  }
  @media (hover: hover) {
    a:hover:not([aria-current]) {
      text-decoration: underline;
      text-underline-offset: 4px;
    }
  }
  :host([bar]) nav {
    flex-direction: row;
  }
  :host([bar]) a {
    flex: 1 1 0;
    justify-content: center;
    min-height: 48px;
    padding: 0 4px;
  }
`;
