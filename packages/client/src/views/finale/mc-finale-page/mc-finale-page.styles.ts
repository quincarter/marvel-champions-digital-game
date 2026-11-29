import { css } from "lit";

/**
 * The page: the yellow ground with an ink dot grid, and the body: the comic grid (58.5% of the width) beside the copy column, or a page spread
 * full-bleed over the copy band; a phone stacks the parts and the body scrolls.
 */
export const McFinalePageStyles = css`
  :host {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background-color: var(--mc-fill-caution);
    background-image: radial-gradient(color-mix(in srgb, var(--mc-fill-ink) 18%, transparent) 1px, transparent 1.5px);
    background-size: 10px 10px;
    background-position: 6px 6px;
    color: var(--mc-text-ink-on-hue);
  }
  .body {
    box-sizing: border-box;
    height: 100%;
    display: grid;
    grid-template-columns: 58.5fr 41.5fr;
    column-gap: 24px;
    padding: 24px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  :host([phone]) .body {
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  .grid {
    min-height: 0;
  }
  :host([phone]) .grid {
    flex: none;
    height: 42vh;
    min-height: 260px;
  }
  .copy {
    min-height: 0;
  }
  :host([spread]) .body {
    display: flex;
    flex-direction: column;
    padding: 0 0 24px;
    gap: 0;
  }
  :host([spread]) .copy {
    flex: none;
    padding: 24px 24px 0;
  }
  .spread {
    all: unset;
    box-sizing: border-box;
    position: relative;
    display: block;
    flex: 1 1 0;
    min-height: 160px;
    overflow: hidden;
    border: 3px solid var(--mc-line-ink-on-hue, #1c1a17);
  }
  .spread mc-page-crop {
    position: absolute;
    inset: 0;
  }
  .bubble {
    position: absolute;
    right: 16px;
    bottom: 16px;
    max-width: min(320px, calc(100% - 32px));
  }
  .spread.lettered {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 12px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    cursor: pointer;
  }
  .spread.lettered:focus-visible {
    outline: 3px solid var(--mc-line-red);
    outline-offset: -6px;
  }
  .page {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
  }
  .page img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    border: 3px solid var(--mc-line-paper, #f4efe4);
  }
  .hint {
    flex: none;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1px;
  }
  .status {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
    padding: 16px;
  }
  .status p {
    margin: 0;
    font-size: 16px;
    line-height: 1.4;
    max-width: 60ch;
  }
  .status mc-button {
    height: 48px;
    min-width: 200px;
  }
`;
