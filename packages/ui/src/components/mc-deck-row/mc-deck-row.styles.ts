import { css } from "lit";

export const McDeckRowStyles = css`
  :host {
    display: block;
    min-width: 0;
  }
  .listing {
    position: relative;
    height: var(--mc-deck-row-height, 84px);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .listing mc-media-row {
    position: absolute;
    inset: 0;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 98px;
    padding: 10px;
    background: var(--mc-fill-parchment);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
  }
  .row[data-open] {
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .row[data-heavy] {
    border-width: 5px;
    padding: 7px;
  }
  .thumb {
    flex: none;
    align-self: stretch;
    width: 56px;
    min-height: 56px;
  }
  .words {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .name {
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: 15px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .source,
  .verdict {
    font-weight: 700;
    font-size: var(--mc-small-11);
    letter-spacing: 1px;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .source {
    opacity: 0.75;
  }
  .verdict[data-status="ok"] {
    color: var(--mc-text-heal);
  }
  .verdict[data-status="blocked"] {
    color: var(--mc-text-red);
  }
  .act {
    flex: none;
    width: 96px;
    height: 44px;
  }
  .eyebrow {
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1px;
    text-transform: uppercase;
    opacity: 0.75;
    overflow-wrap: anywhere;
  }
  .name[data-dim] {
    opacity: 0.7;
  }

  /* The seat look: the deck part of a room's seat row, which has its own frame, so none here. */
  :host([look="seat"]) .row {
    align-items: flex-start;
    min-height: 0;
    padding: 0;
    background: none;
    border: 0;
    color: inherit;
  }
  :host([look="seat"]) .thumb {
    align-self: auto;
    display: block;
    width: 56px;
    height: 56px;
    min-height: 0;
  }
  .blank {
    box-sizing: border-box;
    display: grid;
    place-items: center;
    border: 2px solid color-mix(in srgb, var(--mc-line-ink) 45%, transparent);
    font-family: var(--mc-font-display);
    font-size: 30px;
    opacity: 0.6;
  }
  :host([look="seat"]) .words {
    gap: 2px;
  }
  :host([look="seat"]) .name {
    line-height: normal;
    white-space: normal;
    overflow: visible;
    overflow-wrap: anywhere;
  }
  :host([look="seat"]) .source {
    font-weight: 400;
    font-size: 12px;
    letter-spacing: 0;
    text-transform: none;
    white-space: normal;
    overflow: visible;
    opacity: 0.85;
    overflow-wrap: anywhere;
  }
  @container mc-screen (max-width: 600px) {
    .act {
      width: 76px;
    }
  }
`;
