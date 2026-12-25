import { css } from "lit";

/**
 * The page: the box art faded across it, the ink bar, then the body (a phone: one scrolling page of the story and, across its foot,
 * the coloured pane with a paper panel; wide: the left column and the coloured right pane flush to the right edge with a paper panel
 * hugging the decks and sections), the phone strip, the error line and the ink action bar, with the "which deck?" chooser over all
 * of it. Layout is flow, grid and native scrolling; while a call scrolls itself (role-building) the page and the left column do not.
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
  /* The decks' paper panel comes as one, so it never stands empty. With a pool it holds the handled rows instead. */
  :host([entering]) .panel:not(:has(> mc-briefing-handled)) {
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
  /* The coloured pane: the chosen ground, the box art over it, the dark veil and its frame. */
  .pane {
    position: relative;
    isolation: isolate;
    background: var(--pane-ground);
  }
  .pane-art {
    position: absolute;
    inset: 0;
    opacity: 0.34;
    z-index: -2;
    pointer-events: none;
  }
  .pane::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    background: color-mix(in srgb, var(--mc-fill-ink-on-hue) 34%, transparent);
    box-shadow: inset 0 0 0 3px color-mix(in srgb, var(--mc-fill-ink-on-hue) 34%, transparent);
    pointer-events: none;
  }
  .panel {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
    box-sizing: border-box;
    padding: 12px;
    background: var(--mc-fill-paper);
    border: 2px solid var(--mc-line-ink);
  }
  /* Phone: one scrolling page from under the bar to the strip. */
  .page {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .page .story {
    padding: 20px var(--gutter) 0;
  }
  .page .pane {
    margin-top: 20px;
    padding: 20px 4px 16px;
  }
  .page[data-own] {
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .page[data-own] .story {
    flex: 1 1 0;
    min-height: 0;
    padding-bottom: 12px;
  }
  /* Wide: the left column scrolls on its own, and the right pane sits flush to the right edge. */
  .columns {
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 58fr) minmax(0, 42fr);
  }
  .left {
    min-height: 0;
    min-width: 0;
    padding: 20px 16px 16px var(--gutter);
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
  }
  .left[data-own] {
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .left[data-own] .story {
    flex: 1 1 0;
    min-height: 0;
  }
  .right {
    display: flex;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
    padding: 28px;
  }
  @container (min-width: 1000px) {
    .right {
      padding: 40px;
    }
  }
  .right .panel {
    flex: 0 1 auto;
    min-height: 0;
    padding: 16px;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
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
    height: var(--action-height);
  }
  mc-briefing-call[owns-scroll] {
    flex: 1 1 0;
    min-height: 0;
  }
`;
