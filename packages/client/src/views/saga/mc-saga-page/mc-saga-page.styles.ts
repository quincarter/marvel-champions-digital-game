import { css } from "lit";

/**
 * The page: the ink bar, then the body (wide: the featured card beside the shelf; stacked: one scrolling page whose art collapses
 * as it scrolls and whose card head stays pinned under the bar), and for the stacked layout the ink action bar with the one big
 * button. Layout is flow, grid and native scrolling.
 */
export const McSagaPageStyles = css`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
  }
  mc-top-bar {
    flex: none;
  }
  mc-top-bar[compact] {
    --mc-top-bar-back-min: 44px;
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    container-type: size;
  }
  .heading {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .heading mc-section-header {
    flex: 1 1 0;
    min-width: 0;
  }
  .toggle {
    flex: none;
    width: 130px;
    height: 44px;
    --mc-button-size: 10px;
  }
  .note {
    margin: 8px 0 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.5;
  }
  /* Wide: the card at the left, the shelf at the right (its three rows fill the column). */
  .wide {
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr);
    gap: var(--gutter);
    padding: var(--gutter);
  }
  .wide mc-saga-card {
    min-height: 0;
  }
  .shelf-col {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    gap: 12px;
  }
  .shelf-col mc-saga-volumes {
    flex: 1 1 0;
  }
  /* Stacked: one scroller from under the bar to the action bar. */
  .page {
    --art-h: min(300px, 40cqh);
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .art-wrap {
    position: relative;
    z-index: 1;
    box-sizing: border-box;
    height: var(--art-h);
    margin: var(--gutter) var(--gutter) 0;
    padding: 3px;
    border: 6px solid var(--mc-fill-red);
    box-shadow: inset 0 0 0 3px var(--mc-fill-ink);
    background: var(--mc-fill-ink);
    transform-origin: 50% 0;
    /* Fade and shrink ease out; the move is linear at half the scroll's speed. */
    animation-name: saga-art-fade, saga-art-move;
    animation-timing-function: ease-out, linear;
    animation-fill-mode: both;
    animation-timeline: scroll(nearest block), scroll(nearest block);
    animation-range: 0 var(--art-h);
  }
  .art-wrap mc-saga-art {
    height: 100%;
  }
  @keyframes saga-art-fade {
    to {
      opacity: 0;
      scale: 0.9;
    }
  }
  @keyframes saga-art-move {
    to {
      translate: 0 calc(var(--art-h) * 0.5);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .art-wrap {
      animation-name: saga-art-fade-only;
      animation-timing-function: ease-out;
      animation-timeline: scroll(nearest block);
    }
    @keyframes saga-art-fade-only {
      to {
        opacity: 0;
      }
    }
  }
  /* Where animations are not linked to scroll (iOS and Linux WebKit) the page sets the same values from its scroll event. */
  :host([fallback]) .art-wrap {
    animation: none;
  }
  .pinned,
  .tail {
    position: relative;
    box-sizing: border-box;
    margin: 0 var(--gutter);
    padding: 10px 12px;
    border: 6px solid var(--mc-fill-red);
    box-shadow: inset 0 0 0 3px var(--mc-fill-ink);
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  /* The head and the two buttons stay under the top bar while the rest of the page scrolls past. */
  .pinned {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding-bottom: 12px;
  }
  .tail {
    border-top: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-bottom: 16px;
  }
  .tail p {
    margin: 0;
    font-weight: 800;
    line-height: 1.4;
  }
  .tail .sub {
    font-size: 11px;
    opacity: 0.75;
    white-space: pre-line;
  }
  .tail .foot {
    font-size: 9.5px;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.5;
  }
  /* Long enough that the art can scroll away completely, however few volumes there are. */
  .shelf {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-height: 100cqh;
    padding: 18px var(--gutter) var(--gutter);
  }
  .failed {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
    padding: var(--gutter);
  }
  .failed p {
    margin: 0;
    font-weight: 800;
    font-size: 14px;
  }
  .failed mc-button {
    width: min(320px, 100%);
    height: 52px;
    --mc-button-size: 18px;
  }
  .error {
    flex: none;
    margin: 0;
    padding: 6px var(--gutter);
    font-weight: 800;
    font-size: var(--mc-small-12);
    letter-spacing: 1.2px;
    color: var(--mc-text-red);
    background: var(--mc-fill-paper);
  }
  .failed {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
    padding: var(--gutter);
  }
  .failed p {
    margin: 0;
    font-weight: 800;
    font-size: 14px;
  }
  .failed mc-button {
    width: min(320px, 100%);
    height: 52px;
    --mc-button-size: 18px;
  }
  .error {
    flex: none;
    margin: 0;
    padding: 6px var(--gutter);
    font-weight: 800;
    font-size: var(--mc-small-12);
    letter-spacing: 1.2px;
    color: var(--mc-text-red);
    background: var(--mc-fill-paper);
  }
  .bar {
    flex: none;
    display: flex;
    align-items: center;
    box-sizing: border-box;
    height: var(--action-height);
    padding: 0 12px;
    background: var(--mc-fill-ink);
  }
  .bar mc-saga-cta {
    flex: 1 1 0;
    --saga-cta-height: 52px;
  }
`;
