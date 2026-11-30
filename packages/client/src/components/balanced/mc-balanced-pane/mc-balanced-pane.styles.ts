import { css } from "lit";

export const McBalancedPaneStyles = css`
  :host {
    display: block;
    min-width: 0;
    color: var(--mc-text-paper-on-ink, #f4efe4);
    --mc-text-ink: #f4efe4;
    --mc-line-ink: #f4efe4;
  }
  h2 {
    margin: 0 0 8px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 25px;
    line-height: 1;
  }
  .intro,
  .note,
  .foot {
    margin: 0 0 10px;
    font-size: 14px;
    line-height: 1.35;
  }
  .foot {
    font-weight: 800;
  }
  h3 {
    margin: 8px 0 2px;
    font-size: var(--mc-small-11);
    letter-spacing: 1px;
  }
  ul {
    margin: 0 0 4px;
    padding: 0;
    list-style: none;
  }
  li {
    position: relative;
    padding-left: 16px;
    margin-bottom: 2px;
    font-size: 14px;
    line-height: 1.35;
  }
  li::before {
    content: "";
    position: absolute;
    left: 0;
    top: 0.5em;
    width: 5px;
    height: 5px;
    background: currentColor;
  }
  .toggles {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin-top: 6px;
  }
  mc-balanced-option {
    --mc-text-ink: #1c1a17;
    --mc-line-ink: #1c1a17;
  }
`;
