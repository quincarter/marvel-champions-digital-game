import { css } from "lit";

export const McIssueVillainStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    background: #1c1a17;
  }
  .art {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .stamp {
    position: absolute;
    top: 10px;
    left: 10px;
  }
  .recap {
    flex: none;
    margin: 0;
    padding: 10px 12px;
    box-sizing: border-box;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    border: 2px solid var(--mc-line-ink-on-hue, var(--mc-text-ink-on-hue));
    font-style: italic;
    font-weight: 800;
    font-size: 12px;
    line-height: 1.3;
  }
`;
