import { css } from "lit";

export const McAccountMethodsStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
    max-width: 640px;
  }
  h2 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-size: 24px;
    letter-spacing: 0.04em;
  }
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.4;
  }
  .error {
    font-weight: 700;
    color: var(--mc-fill-red-deep);
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    padding: 10px 12px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
    border-radius: var(--mc-radius);
  }
  .text {
    flex: 1 1 200px;
    min-width: 0;
  }
  .name {
    font-weight: 700;
  }
  .meta {
    font-size: 13px;
    opacity: 0.8;
    overflow-wrap: anywhere;
  }
  .why {
    opacity: 1;
  }
  .adds {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-width: 440px;
  }
  mc-button {
    --mc-button-min-height: 44px;
    --mc-button-size: 14px;
  }
`;
