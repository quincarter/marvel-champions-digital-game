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
    grid-template-rows: minmax(0, 1fr);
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
    height: 42cqh;
    min-height: 260px;
  }
  .column {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 20px;
    min-height: 0;
    min-width: 0;
  }
  :host([phone]) .column {
    flex: none;
  }
  .copy {
    flex: none;
  }
  .run {
    flex: 0 1 auto;
    order: -1;
  }
  :host([phone]) .run,
  :host([spread]) .run {
    order: 0;
    overflow: visible;
  }
  /* The moment (#1682) and the run panel above the buttons, in the column's one scroller. */
  .tale {
    display: flex;
    flex-direction: column;
    gap: 14px;
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .tale[data-more] {
    -webkit-mask-image: linear-gradient(to bottom, var(--mc-fill-ink) calc(100% - 36px), transparent);
    mask-image: linear-gradient(to bottom, var(--mc-fill-ink) calc(100% - 36px), transparent);
  }
  .tale > * {
    flex: none;
  }
  .tale > .run {
    order: 0;
    overflow: visible;
  }
  /* A short wide screen (a tablet held sideways): a narrower margin leaves the moment its height. */
  @container mc-screen (min-height: 501px) and (max-height: 800px) {
    :host(:not([phone])) .body.with-moment {
      padding-block: 16px;
    }
  }
  :host([spread]) .body {
    display: flex;
    flex-direction: column;
    padding: 0 0 24px;
    gap: 0;
  }
  :host([spread]) .column {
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
  /* A phone scrolls, so the moment must not squeeze the page spread to nothing. */
  :host([phone]) .with-moment .spread {
    flex: none;
    height: 42cqh;
  }
  /* A phone held sideways: the moment leads the page, or its entrance would play below the fold. */
  :host([phone]) .body > .lead {
    flex: none;
  }
  :host([spread]) .lead {
    padding: 16px 24px;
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
  .credit {
    flex: none;
    font-size: var(--mc-small-11);
    opacity: 0.7;
  }
  .credit.on-page {
    position: absolute;
    left: 8px;
    bottom: 6px;
    max-width: calc(100% - 16px);
    padding: 2px 6px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    opacity: 0.85;
  }
`;
