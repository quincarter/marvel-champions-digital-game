import { css } from "lit";

/**
 * The page's own parts inside the campaign frame (`components/campaign/mc-campaign-page`: the art, the ink bar and the action slot):
 * the tab rail, then the tab's body (Overview, Log and Issues scroll as one; Heroes lays its own columns out and scrolls them) and, on
 * the Heroes tab, the ink action bar with the one edit button.
 */
export const McDossierPageStyles = css`
  :host {
    display: block;
    width: 100%;
    height: 100%;
  }
  mc-campaign-page {
    --bar-height: auto;
  }
  mc-tab-rail {
    flex: none;
    min-height: 44px;
  }
  .copy {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 10px;
    padding: 8px var(--gutter) 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1px;
  }
  .copy .notice {
    flex: 1 1 100%;
    color: var(--mc-text-red);
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    padding: var(--gutter);
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
  }
  .body > :not(mc-campaign-status) {
    flex: none;
  }
  .body[data-tab="heroes"] {
    overflow: hidden;
  }
  .body[data-tab="heroes"] > mc-dossier-heroes {
    flex: 1 1 0;
    min-height: 0;
  }
  /* The entrance (#1680): the hero's bubble at 120ms, the rows of every list from 140ms (one every 70ms), then the marks. */
  :host([entering]) {
    --mc-enter-row: mc-enter 220ms ease-out both;
    --mc-enter-row-delay: 140ms;
    --mc-enter-step-ms: 70ms;
    --mc-bubble-pop: mc-bubble-pop 380ms 120ms ease-out both;
    --mc-enter-mark: mc-enter-stamp 320ms 620ms ease-out both;
  }
  /* Another tab turns in like a page: 200ms, from the side it stands on. */
  @keyframes mc-tab-next {
    from {
      opacity: 0.3;
      clip-path: inset(0 0 0 100%);
    }
    to {
      clip-path: inset(0);
    }
  }
  @keyframes mc-tab-prev {
    from {
      opacity: 0.3;
      clip-path: inset(0 100% 0 0);
    }
    to {
      clip-path: inset(0);
    }
  }
  :host([turned="next"]) .body > * {
    animation: mc-tab-next 200ms ease-out;
  }
  :host([turned="prev"]) .body > * {
    animation: mc-tab-prev 200ms ease-out;
  }
  .bar {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    height: var(--action-height);
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  .edit {
    flex: 0 1 425px;
    min-width: 240px;
    height: 62px;
    --mc-button-size: 16px;
  }
  :host([phone]) .bar {
    padding: 0 12px;
  }
  :host([phone]) .edit {
    flex: 1 1 0;
    min-width: 0;
  }
`;
