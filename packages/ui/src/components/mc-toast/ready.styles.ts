import { css } from "lit";

/**
 * The room's ready check toast. Flowed, not placed in px: the panel is as tall as its words (the layer anchors it by its
 * top edge and caps its height, `max-height: inherit`) and a long list of rows scrolls inside it. The `compact` panel
 * (over a game's top bar) is the exception: a fixed box holding one line.
 */
export const ReadyToastStyles = css`
  .panel.ready:not(.compact) {
    position: relative;
    inset: auto;
    display: flex;
    flex-direction: column;
    max-height: inherit;
  }
  .panel.ready .ready-body {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 14px 12px;
    min-height: 0;
  }
  .panel.ready:not(.compact) .ready-body {
    position: static;
    flex: 1 1 auto;
  }
  .ready-body.has-close {
    padding-right: 56px;
  }
  .ready-text {
    display: contents;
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

  /* One line over the game's top bar: the words on the left, the buttons on the right, the time as a thin bar. */
  .panel.ready.compact {
    overflow: hidden;
  }
  .panel.ready.compact .ready-body {
    position: absolute;
    inset: 0;
    flex-direction: row;
    align-items: stretch;
    gap: 8px;
    padding: 3px 6px 5px 10px;
  }
  .compact .ready-text {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
    gap: 1px;
  }
  .compact .ready-head {
    justify-content: flex-start;
    gap: 8px;
  }
  .compact .ready-head .heading {
    flex: 0 1 auto;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .compact .ready-detail {
    font-size: 11px;
    line-height: 1.2;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .compact .ready-track {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 3px;
  }
  .compact .ready-buttons {
    gap: 6px;
  }
  .compact .ready-button {
    flex: 0 0 auto;
    min-width: 66px;
  }
  .compact .ready-button mc-button {
    min-height: 0;
  }
  /* The x that puts the bar away: a touch-size square in the bar's own height, at its right end. */
  .panel.ready.compact .ready-body.has-close {
    padding-right: 48px;
  }
  .compact .ready-close {
    top: 50%;
    right: 2px;
    width: 40px;
    height: 40px;
    transform: translateY(-50%);
  }
  .compact .ready-button .glyph {
    top: 1px;
    right: 3px;
    padding: 0 3px;
    font-size: 9px;
    line-height: 12px;
  }
  /* A narrow bar (a phone upright, beside Chat): the heading on its own line, the time and the detail under it. */
  @media (max-width: 480px) {
    .compact .ready-text {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      align-content: center;
      column-gap: 8px;
    }
    .compact .ready-head {
      display: contents;
    }
    .compact .ready-head .heading {
      grid-column: 1 / -1;
    }
    /* "Not yet" and "Aún no" need this much beside their glyph at 375 px; the heading column gives way instead. */
    .compact .ready-button {
      min-width: 68px;
    }
  }
  /* A short window (a phone held sideways): the bar is one line tall, so heading, time and detail share it. */
  @media (max-height: 460px) {
    .compact .ready-text {
      flex-direction: row;
      align-items: center;
      gap: 10px;
    }
    .compact .ready-head {
      flex: none;
    }
    .compact .ready-detail {
      flex: 1 1 auto;
      min-width: 0;
    }
  }
`;
