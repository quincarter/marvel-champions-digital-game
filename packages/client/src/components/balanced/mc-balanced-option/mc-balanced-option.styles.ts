import { css } from "lit";

export const McBalancedOptionStyles = css`
  :host {
    display: block;
    min-width: 0;
  }
  button {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: flex-start;
    gap: 12px;
    width: 100%;
    min-height: 64px;
    padding: 14px;
    cursor: pointer;
    background: var(--mc-fill-card);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
  }
  button[data-chosen] {
    border: 4px solid var(--mc-line-red);
    padding: 12px;
  }
  button:hover {
    filter: brightness(0.97);
  }
  button:focus-visible {
    outline: 3px solid var(--mc-line-red);
    outline-offset: 2px;
  }
  .mark {
    flex: none;
    position: relative;
    width: 20px;
    height: 20px;
    box-sizing: border-box;
    border: 2px solid var(--mc-line-ink);
  }
  .mark.radio {
    border-radius: 50%;
  }
  button[data-chosen] .mark.radio::after {
    content: "";
    position: absolute;
    inset: 3px;
    border-radius: 50%;
    background: var(--mc-fill-red);
  }
  button[data-chosen] .mark.check::after {
    content: "";
    position: absolute;
    left: 5px;
    top: 1px;
    width: 5px;
    height: 10px;
    border: solid var(--mc-line-red);
    border-width: 0 3px 3px 0;
    transform: rotate(40deg);
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .title {
    font-family: var(--mc-font-display);
    font-size: 17px;
  }
  .detail {
    font-size: 13px;
    opacity: 0.75;
    line-height: 1.3;
  }
  .badge {
    flex: none;
    padding: 3px 8px;
    min-width: 36px;
    text-align: center;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 0.8px;
    border: 2px solid var(--mc-line-ink);
  }
  .badge[data-chosen] {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
`;
