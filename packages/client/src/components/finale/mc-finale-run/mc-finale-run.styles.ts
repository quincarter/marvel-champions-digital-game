import { css } from "lit";

export const McFinaleRunStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    color: var(--mc-text-ink-on-hue);
  }
  :host([more]) {
    -webkit-mask-image: linear-gradient(to bottom, var(--mc-fill-ink) calc(100% - 36px), transparent);
    mask-image: linear-gradient(to bottom, var(--mc-fill-ink) calc(100% - 36px), transparent);
  }
  h2 {
    margin: 0 0 10px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 26px;
    letter-spacing: 1px;
  }
  h3 {
    margin: 14px 0 6px;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1px;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .facts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(88px, 1fr));
    gap: 8px;
  }
  .facts li,
  .points,
  .earned li,
  .nearest li {
    box-sizing: border-box;
    padding: 8px 10px;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
  }
  .label {
    display: block;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1px;
    opacity: 0.6;
  }
  .value {
    display: block;
    font-family: var(--mc-font-display);
    font-size: 20px;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .points {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    margin: 8px 0 0;
  }
  .earned ul,
  .nearest ul {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .earned li,
  .nearest li {
    display: grid;
    grid-template-columns: 1fr auto;
    column-gap: 10px;
    row-gap: 2px;
    align-items: baseline;
  }
  .name {
    font-weight: 800;
    font-size: var(--mc-small-12);
    overflow-wrap: anywhere;
  }
  .count {
    font-family: var(--mc-font-display);
    font-size: 18px;
  }
  .description {
    grid-column: 1 / -1;
    font-size: var(--mc-small-11);
    line-height: 1.3;
    opacity: 0.75;
  }
  progress {
    grid-column: 1 / -1;
    appearance: none;
    width: 100%;
    height: 10px;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-paper);
    color: var(--mc-fill-red);
  }
  progress::-webkit-progress-bar {
    background: var(--mc-fill-paper);
  }
  progress::-webkit-progress-value {
    background: var(--mc-fill-red);
  }
  progress::-moz-progress-bar {
    background: var(--mc-fill-red);
  }
  .note {
    margin: 12px 0 0;
    padding: 8px 10px;
    border: 2px dashed var(--mc-line-ink-on-hue);
    font-style: italic;
    font-weight: 700;
    font-size: var(--mc-small-12);
    line-height: 1.3;
  }
`;
