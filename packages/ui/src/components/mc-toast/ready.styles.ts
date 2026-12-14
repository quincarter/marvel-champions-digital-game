import { css } from "lit";

/** The room's ready check toast: flowed (not placed in px) so a long list scrolls inside the box. */
export const ReadyToastStyles = css`
  .panel.ready .ready-body {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 14px 12px;
    min-height: 0;
  }
  .ready-body.has-close {
    padding-right: 56px;
  }
  .ready-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
  }
  .ready-head .heading {
    flex: 1;
    min-width: 0;
  }
  .ready-time {
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.6px;
    color: var(--mc-text-caution);
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .ready-detail {
    font-size: 13px;
    font-weight: 700;
    line-height: 1.3;
  }
  .ready-track {
    flex: none;
    height: 4px;
    background: color-mix(in srgb, var(--mc-fill-paper) 25%, transparent);
  }
  .ready-fill {
    height: 100%;
    width: calc(var(--fraction, 0) * 100%);
    background: var(--mc-fill-caution);
  }
  .ready-rows {
    flex: 1 1 auto;
    min-height: 0;
    margin: 0;
    padding: 0;
    list-style: none;
    overflow-y: auto;
    overscroll-behavior: contain;
    pointer-events: auto;
  }
  .ready-row {
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding: 3px 0;
    font-size: 13px;
    line-height: 1.3;
  }
  .ready-row .mark {
    flex: none;
    width: 1.1em;
    text-align: center;
    font-weight: 800;
  }
  .ready-row .who {
    flex: 1;
    min-width: 0;
    font-weight: 800;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ready-row .status {
    flex: none;
    max-width: 55%;
    text-align: right;
  }
  .ready-row.ready .mark,
  .ready-row.ready .status {
    color: var(--mc-text-caution);
  }
  .ready-row.not-yet .status {
    text-decoration: underline;
  }
  .ready-row.waiting,
  .ready-row.away {
    opacity: 0.8;
  }
  .ready-buttons {
    flex: none;
    display: flex;
    gap: 8px;
    pointer-events: auto;
  }
  .ready-button {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    display: flex;
  }
  .ready-button mc-button {
    flex: 1;
    min-height: 44px;
  }
  .ready-button .glyph {
    position: absolute;
    right: 6px;
    top: 4px;
    padding: 0 4px;
    font-size: 10px;
    font-weight: 800;
    line-height: 14px;
    border: 1px solid currentColor;
    border-radius: 3px;
    pointer-events: none;
  }
  .ready-close {
    right: 6px;
    top: 6px;
    width: 44px;
    height: 44px;
  }
`;
