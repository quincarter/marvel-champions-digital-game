import { css } from "lit";

export const McRunIssueStyles = css`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    box-sizing: border-box;
    overflow: hidden;
    background: #1c1a17;
    color: var(--mc-text-paper);
  }
  :host([status="current"]) {
    background: var(--mc-fill-ink);
    border: 4px solid var(--mc-line-red);
  }
  :host([status="sealed"]) {
    background: #d9d2bd;
    color: var(--mc-text-ink);
    border: 2px solid color-mix(in srgb, var(--mc-line-ink) 30%, transparent);
  }
  :host([status="open"]) {
    background: var(--mc-fill-ink);
  }
  :host([status="finished"]) {
    background: #1c1a17;
  }
  .art {
    position: relative;
    flex: 1 1 0;
    min-height: 60px;
    overflow: hidden;
  }
  .pic {
    position: absolute;
    inset: 0;
  }
  .gray {
    filter: grayscale(1);
  }
  .mark {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-family: var(--mc-font-display);
    font-size: 48px;
    color: var(--mc-text-ink);
    opacity: 0.4;
  }
  .pixels {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    image-rendering: pixelated;
  }
  .sealed {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-family: var(--mc-font-display);
    font-size: 20px;
    color: var(--mc-text-paper);
    text-shadow: 0 0 6px #1c1a17;
  }
  .teaser {
    position: absolute;
    left: 10px;
    bottom: 10px;
    max-width: min(320px, calc(100% - 20px));
  }
  .chip {
    all: unset;
    position: absolute;
    z-index: 2;
    top: 10px;
    right: 10px;
    box-sizing: border-box;
    padding: 4px 8px;
    cursor: pointer;
    background: var(--mc-fill-heal);
    color: var(--mc-text-ink-on-hue);
    border: 2px solid var(--mc-line-ink-on-hue, #1c1a17);
    font-weight: 800;
    font-size: 13px;
    letter-spacing: 0.6px;
  }
  .chip:focus-visible,
  .hit:focus-visible {
    outline: 3px solid var(--mc-line-red);
    outline-offset: -3px;
  }
  .hit {
    all: unset;
    position: absolute;
    inset: 0;
    z-index: 1;
    cursor: pointer;
  }
  .foot {
    flex: none;
    padding: 8px 10px 10px;
    min-width: 0;
  }
  :host([status="finished"]) .foot {
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
  }
  .foot p {
    margin: 0;
  }
  .kicker {
    font-weight: 800;
    font-size: 11px;
    letter-spacing: 0.8px;
    text-transform: uppercase;
    opacity: 0.75;
  }
  :host([status="current"]) .kicker {
    opacity: 0.9;
  }
  :host([status="sealed"]) .kicker {
    opacity: 0.6;
  }
  .title {
    margin-top: 2px;
    font-family: var(--mc-font-display);
    font-size: 16px;
    line-height: 1.05;
    overflow-wrap: anywhere;
  }
  :host([status="current"]) .title {
    font-size: 22px;
  }
  .blurb {
    margin-top: 6px;
    font-size: 12px;
    line-height: 1.35;
    opacity: 0.85;
  }
  .result {
    margin-top: 4px;
    font-size: 11px;
    opacity: 0.7;
  }
  /* A phone's small row: the thumbnail beside the words. */
  :host([layout="row"]) {
    flex-direction: row;
    align-items: center;
    gap: 10px;
    padding: 8px;
  }
  :host([layout="row"]) .art {
    flex: none;
    width: 56px;
    height: 56px;
    min-height: 0;
  }
  :host([layout="row"]) .foot {
    flex: 1 1 0;
    padding: 0;
  }
  :host([layout="row"][status="finished"]) {
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border: 2px solid color-mix(in srgb, var(--mc-line-ink) 25%, transparent);
  }
  :host([layout="row"][status="current"]) {
    flex-direction: column;
    align-items: stretch;
    padding: 10px;
    border-width: 3px;
  }
  :host([layout="row"][status="current"]) .art {
    width: auto;
    height: 110px;
  }
  /* A phone's page-based strip: the whole page crop above the footer. */
  :host([layout="stack"]) {
    border-width: 3px;
    padding: 10px;
  }
  :host([layout="stack"][status="finished"]) {
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border: 2px solid color-mix(in srgb, var(--mc-line-ink) 25%, transparent);
  }
  :host([layout="stack"]) .foot {
    padding: 6px 0 0;
  }
`;
