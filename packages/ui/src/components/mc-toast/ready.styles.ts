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
  .panel.ready .ready-body.has-close {
    padding-right: 56px;
  }
  .ready-text {
    display: contents;
  }
  /* The bar's words, when they open the status box: a press target the height of the bar. */
  .ready-text.pressable {
    cursor: pointer;
    pointer-events: auto;
  }
  .ready-caret {
    display: inline-block;
    margin-right: 4px;
    font-size: 10px;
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
  /* Everyone's status in one box: the count over the rows, which scroll inside it when there are many. */
  .ready-box {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 4px 10px;
    border: 1px solid color-mix(in srgb, currentColor 40%, transparent);
    border-radius: 6px;
    background: color-mix(in srgb, var(--mc-fill-paper) 8%, transparent);
  }
  .ready-count {
    flex: none;
    padding: 2px 0 3px;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.4px;
    border-bottom: 1px solid color-mix(in srgb, currentColor 25%, transparent);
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
    align-items: center;
    gap: 8px;
    padding: 3px 4px;
    margin: 0 -4px;
    border-radius: 4px;
    font-size: 13px;
    line-height: 1.3;
    transition: background-color 280ms ease;
  }
  /* The answer's mark: a plain glyph while waiting, a filled badge once answered (a check, a cross) that pops in. */
  .ready-row .mark {
    flex: none;
    width: 1.5em;
    height: 1.5em;
    line-height: 1.5em;
    border-radius: 50%;
    text-align: center;
    font-weight: 800;
    transition:
      background-color 280ms ease,
      color 280ms ease;
  }
  .ready-row.ready {
    background: color-mix(in srgb, var(--mc-fill-heal) 38%, transparent);
  }
  .ready-row.not-yet {
    background: color-mix(in srgb, var(--mc-fill-red) 38%, transparent);
  }
  .ready-row.ready .mark {
    background: var(--mc-fill-heal);
    color: var(--mc-text-paper);
    animation: ready-mark-pop 360ms cubic-bezier(0.2, 1.6, 0.4, 1) both;
  }
  /* Its own keyframes, so a change from Ready to Not yet (or back) restarts the pop on the same row. */
  .ready-row.not-yet .mark {
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    animation: ready-mark-pop-no 360ms cubic-bezier(0.2, 1.6, 0.4, 1) both;
  }
  @keyframes ready-mark-pop {
    from {
      transform: scale(0.2) rotate(-40deg);
      opacity: 0;
    }
    to {
      transform: none;
      opacity: 1;
    }
  }
  @keyframes ready-mark-pop-no {
    from {
      transform: scale(0.2) rotate(-40deg);
      opacity: 0;
    }
    to {
      transform: none;
      opacity: 1;
    }
  }
  /* The prompt opens from its top edge when it appears and folds back up when it goes. */
  .panel.ready {
    transform-origin: top center;
    animation: ready-open 240ms ease-out both;
  }
  .panel.ready.closing {
    animation: ready-close 200ms ease-in both;
    pointer-events: none;
  }
  @keyframes ready-open {
    from {
      opacity: 0;
      transform: scaleY(0.4) translateY(-6px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @keyframes ready-close {
    from {
      opacity: 1;
      transform: none;
    }
    to {
      opacity: 0;
      transform: scaleY(0.4) translateY(-6px);
    }
  }
  /* Reduced motion, the system's or the game's own (\`still\`): the same states, instantly and in place. */
  .panel.ready.still,
  .panel.ready.still *,
  .panel.ready.still .mark {
    animation: none !important;
    transition: none !important;
  }
  @media (prefers-reduced-motion: reduce) {
    .panel.ready,
    .panel.ready *,
    .ready-row .mark {
      animation: none !important;
      transition: none !important;
    }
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
  @container mc-screen (max-width: 480px) {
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
  @container mc-screen (max-height: 460px) {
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
