import { css } from "lit";

/**
 * The page: the box art faded across it, the ink bar, then the issue's picture (a column, or a banner where there is no width for
 * one) and the paper sheet with its action bar, the "which deck?" chooser over all of it. Layout is flow, grid and native scrolling;
 * while a call scrolls itself (role-building) the sheet does not.
 */
export const McBriefingPageStyles = css`
  :host {
    display: block;
    width: 100%;
    height: 100%;
    container-type: inline-size;
  }
  mc-campaign-page {
    --campaign-art-opacity: 0.12;
  }
  /*
   * The entrance (#1680): the speaker (0ms, the bubble at 120ms), what's different (240ms), the pool and handled rows
   * (340ms, one every 70ms), the decks (860ms), the issue sections and modes (940ms), then one pulse on Open (1100ms
   * to 1500ms).
   */
  :host([entering]) {
    --mc-enter-portrait: mc-enter 220ms ease-out both;
    --mc-bubble-pop: mc-bubble-pop 380ms 120ms ease-out both;
    --mc-enter-row: mc-enter 220ms ease-out both;
    --mc-enter-row-delay: 400ms;
    --mc-enter-step-ms: 70ms;
    --mc-enter-cta: mc-enter-pulse 400ms 1100ms ease-in-out;
  }
  :host([entering]) mc-briefing-differences {
    animation: mc-enter 220ms 240ms ease-out both;
  }
  :host([entering]) :is(mc-briefing-pool, mc-briefing-handled) {
    animation: mc-enter 220ms 340ms ease-out both;
  }
  /* The decks' column comes as one, so it never stands empty. With a pool it holds the handled rows instead. */
  :host([entering]) .aside:not(:has(> mc-briefing-handled)) {
    animation: mc-enter 240ms 860ms ease-out both;
  }
  :host([entering])
    :is(
      mc-briefing-scheme,
      mc-briefing-mission,
      mc-briefing-shield,
      mc-briefing-easier-start,
      mc-briefing-setup-variants,
      mc-briefing-modes
    ) {
    animation: mc-enter 240ms 940ms ease-out both;
  }
  .marker {
    position: relative;
    flex: none;
    margin: 0;
    padding: 4px var(--gutter);
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.1px;
    text-transform: uppercase;
    text-align: right;
  }
  .guide {
    height: 44px;
    --mc-button-size: 14px;
  }
  .body {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .story {
    display: flex;
    flex-direction: column;
    gap: 20px;
    min-width: 0;
  }
  .composing {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  /* The picture at the left, the paper sheet and its action bar at the right. */
  .columns {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
  }
  mc-briefing-hero {
    flex: 0 0 39%;
    border-right: 5px solid var(--mc-line-ink);
  }
  .paper {
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    background: var(--mc-fill-paper);
    container-type: inline-size;
  }
  .sheet,
  .page {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .sheet {
    display: flex;
    flex-direction: column;
    gap: 28px;
    padding: 32px clamp(16px, 4cqw, 44px) 24px;
  }
  .sheet > * {
    flex: none;
  }
  .cols {
    display: flex;
    flex-direction: column;
    gap: 28px;
  }
  .aside {
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
  }
  @container (min-width: 720px) {
    .cols {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 340px);
      align-items: start;
      gap: 40px;
    }
  }
  /* A call that scrolls itself takes the sheet's height; the decks beside it scroll on their own. */
  .sheet[data-own] {
    overflow: hidden;
  }
  .sheet[data-own] .cols {
    flex: 1 1 0;
    min-height: 0;
    align-items: stretch;
  }
  .sheet[data-own] .left {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .sheet[data-own] .story {
    flex: 1 1 0;
    min-height: 0;
  }
  .sheet[data-own] .aside {
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  /* A phone: one scrolling page between the banner and the bar. */
  .page {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 12px var(--gutter) 16px;
  }
  .page > * {
    flex: none;
  }
  .page[data-own] {
    overflow: hidden;
  }
  .page[data-own] .story {
    flex: 1 1 0;
    min-height: 0;
  }
  /* Too narrow for two columns (a phone, a tablet upright): the picture is a banner over the sheet. */
  @container (max-width: 899px) {
    .columns {
      flex-direction: column;
    }
    mc-briefing-hero {
      flex: 0 0 min(250px, 30%);
      border-right: 0;
      border-bottom: 3px solid var(--mc-line-ink);
    }
  }
  /* A phone held sideways has the width for the picture beside the page, and no height to spare over it. */
  @container (min-width: 600px) and (max-width: 999px) {
    :host([phone]) .columns {
      flex-direction: row;
    }
    :host([phone]) mc-briefing-hero {
      flex: 0 0 32%;
      border-bottom: 0;
      border-right: 3px solid var(--mc-line-ink);
    }
  }
  .columns[data-plain],
  :host([phone]) .columns[data-plain] {
    flex-direction: column;
  }
  .columns[data-plain] mc-briefing-hero,
  :host([phone]) .columns[data-plain] mc-briefing-hero {
    flex: none;
    border-right: 0;
    border-bottom: 3px solid var(--mc-line-ink);
  }
  mc-briefing-watch-strip {
    flex: none;
  }
  mc-campaign-status.status {
    flex: none;
    --campaign-status-padding: 4px var(--gutter);
    background: var(--mc-fill-paper);
    position: relative;
  }
  mc-briefing-action-bar {
    position: relative;
    flex: none;
  }
  mc-briefing-call[owns-scroll] {
    flex: 1 1 0;
    min-height: 0;
  }
`;
