import { css } from "lit";

/**
 * The page: the dark ground with a dot grid and the faded box art, and the body (the torn photo on the left, 42% of the width, and the
 * sheet vertically centred beside it; stacked and scrolling on a phone).
 */
export const McRewindPageStyles = css`
  :host {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background-color: var(--mc-fill-void);
    background-image: radial-gradient(color-mix(in srgb, var(--mc-text-paper) 14%, transparent) 1px, transparent 1.5px);
    background-size: 22px 22px;
    color: var(--mc-text-paper);
  }
  .page-art {
    position: absolute;
    inset: 0;
    opacity: 0.12;
    pointer-events: none;
  }
  :host([lost]) .page-art {
    filter: grayscale(1);
    opacity: 0.2;
  }
  mc-rewind-tear {
    display: none;
  }
  :host([entering="tear"]) mc-rewind-tear {
    display: block;
  }
  /* The entrance (#1680): the tag stamps on, the taunt pops, the rows of the log follow. After the tear it all waits for it. */
  :host([entering]) {
    --at: 0ms;
    --mc-enter-mark: mc-enter-stamp 320ms var(--at) ease-out both;
    --mc-bubble-pop: mc-bubble-pop 380ms calc(var(--at) + 120ms) ease-out both;
    --mc-enter-row: mc-enter 220ms ease-out both;
    --mc-enter-row-delay: calc(var(--at) + 260ms);
    --mc-enter-step-ms: 70ms;
    --mc-enter-cta: mc-enter-pulse 300ms calc(var(--at) + 460ms) ease-in-out;
  }
  :host([entering="tear"]) {
    --at: 1300ms;
  }
  .body {
    position: relative;
    box-sizing: border-box;
    height: 100%;
    display: grid;
    grid-template-columns: 42% minmax(0, 1fr);
    column-gap: 40px;
    align-items: center;
    padding: 46px 40px 40px 40px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .photo {
    align-self: stretch;
    margin: 0 0 12px;
  }
  :host([phone]) .body {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 24px;
    padding: 16px;
  }
  :host([phone]) .photo {
    flex: none;
    height: 260px;
    margin: 0;
  }
  :host([phone]) .sheet {
    --size: 40px;
  }
`;
