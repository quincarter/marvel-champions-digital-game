import { css } from "lit";

export const McDeckDetailsStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    min-height: 0;
    background: var(--mc-fill-paper);
    box-shadow: inset 0 0 0 3px var(--mc-line-ink);
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    padding: 14px 8px 0 14px;
  }
  .art {
    display: block;
    width: 100%;
    aspect-ratio: 2 / 1;
    min-height: 110px;
    max-height: 200px;
    margin-bottom: 10px;
  }
  .art mc-picture-tile {
    height: 100%;
  }
  .title {
    font-size: 20px;
    font-weight: 800;
    line-height: 1.2;
    overflow-wrap: anywhere;
    padding-bottom: 2px;
  }
  .who,
  .counts {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    padding-bottom: 2px;
  }
  .who {
    font-size: 14px;
    line-height: 1.2;
    opacity: 0.75;
  }
  .counts {
    font-size: var(--mc-small-12, 12px);
    line-height: 1.2;
    opacity: 0.75;
  }
  .status {
    font-size: var(--mc-small-12, 12px);
    font-weight: 700;
    line-height: 1.2;
    padding-bottom: 2px;
  }
  .missing {
    font-size: var(--mc-small-12, 12px);
    line-height: 1.2;
    opacity: 0.75;
    padding-bottom: 2px;
  }
  .gap {
    height: 10px;
  }
  mc-section-header {
    height: 16px;
  }
  mc-bar-chart {
    margin-bottom: 10px;
  }
  mc-stat-tiles {
    margin-bottom: -4px;
  }
  .end {
    height: 6px;
  }
  mc-action-bar {
    flex: none;
  }
  mc-button {
    --mc-button-size: 13px;
    height: 44px;
  }
  mc-button[data-wide] {
    height: 52px;
  }
`;
