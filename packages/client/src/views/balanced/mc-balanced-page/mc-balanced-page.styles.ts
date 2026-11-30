import { css } from "lit";

/**
 * The page: the box art faded across it, the ink bar, the body (the choice, and the coloured pane beside it flush to the right edge where
 * it fits, else stacked below it; the body scrolls) and the ink action bar with Continue.
 */
export const McBalancedPageStyles = css`
  :host {
    --gutter: 24px;
    --action-height: 88px;
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
  }
  :host([phone]) {
    --gutter: 16px;
    --action-height: 80px;
  }
  .body {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  :host([split]) .body {
    display: grid;
    /* The choice column and its two gutters (view/campaign-balanced-layout.ts): the pane starts where the old layout put it. */
    grid-template-columns: calc((100cqw - 72px) * 0.46 + 48px) minmax(0, 1fr);
    align-items: stretch;
  }
  :host([wide]) .body {
    grid-template-columns: calc(min(560px, max(400px, 40cqw)) + 48px) minmax(0, 1fr);
  }
  .choice {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    padding: var(--gutter);
  }
  h1 {
    margin: 0 0 2px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 24px;
    line-height: 1;
  }
  .choice p {
    margin: 0;
    font-size: 14px;
    line-height: 1.4;
    opacity: 0.85;
  }
  .choice p.strong {
    font-weight: 800;
    opacity: 1;
    margin-bottom: 6px;
  }
  .modes {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-bottom: 6px;
  }
  .credit {
    height: 60px;
    --mc-button-size: 17px;
  }
  .pane {
    position: relative;
    isolation: isolate;
    box-sizing: border-box;
    padding: var(--gutter) 28px;
    background: var(--pane-ground);
  }
  :host([split]) .pane {
    min-height: 100%;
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
  :host([phone]) .pane {
    padding: 20px var(--gutter);
  }
  .bar {
    position: relative;
    flex: none;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    box-sizing: border-box;
    height: var(--action-height);
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  .cta {
    flex: 0 1 360px;
    min-width: 240px;
    height: 52px;
    --mc-button-size: 16px;
  }
  :host([phone]) .bar {
    padding: 0 12px;
  }
  :host([phone]) .cta {
    flex: 1 1 0;
    min-width: 0;
  }
`;
