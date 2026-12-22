import { css } from "lit";

/** The finger-sized targets: a touch pointer, or a screen narrower than a desktop's. */
const touchSizes = css`
  .new {
    height: 44px;
  }
`;

export const McDecksListStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    height: 100%;
    min-height: 0;
  }
  /* A short screen (a phone on its side) cannot fit the rows' 100px floor and an open Import / Export field: the section
     itself scrolls (#1120). Only there, so a taller screen never clips the buttons' outlines at its edge. */
  @container mc-screen (max-height: 560px) {
    :host {
      overflow-x: hidden;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
    }
  }
  .head,
  .status,
  .filters,
  .io {
    flex: none;
  }
  .new {
    flex: none;
    height: 28px;
    min-width: 96px;
  }
  .status {
    display: flex;
    gap: 6px;
    margin: 0;
    font-size: 13px;
    line-height: 1.3;
    font-weight: 700;
  }
  .status[data-tone="error"] {
    color: var(--mc-text-red);
  }
  .status[data-tone="success"] {
    color: var(--mc-text-heal);
  }
  .scroll {
    flex: 1;
    min-height: 100px;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }
  .row {
    display: block;
  }
  .empty {
    margin: 8px 4px;
    font-size: 14px;
    opacity: 0.75;
  }
  @media (pointer: coarse) {
    ${touchSizes}
  }
  @container mc-screen (max-width: 1279px) {
    ${touchSizes}
  }
`;
