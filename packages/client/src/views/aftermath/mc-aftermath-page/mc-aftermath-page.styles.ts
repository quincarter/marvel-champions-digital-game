import { css } from "lit";

/**
 * The page, on the ink ground. Wide: the story panel on the left (a dashed rule between), then the heroes' columns scrolling over the
 * ink action bar. A phone: the stamp on top, then one column that scrolls the story and the columns together, and the bar.
 */
export const McAftermathPageStyles = css`
  :host {
    --action-height: 88px;
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-body);
  }
  :host([phone]) {
    --action-height: 72px;
  }
  :host([comic]) {
    background: transparent;
  }
  .page-art {
    position: absolute;
    inset: 0;
    opacity: 0.12;
    pointer-events: none;
  }
  .main {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    grid-template-columns: min(645px, 44.8%) minmax(0, 1fr);
  }
  .story {
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding-top: 70px;
    border-right: 1px dashed color-mix(in srgb, var(--mc-text-paper) 15%, transparent);
  }
  .story mc-aftermath-story {
    flex: 1 1 0;
    min-height: 0;
  }
  .right {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .scroll {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
  }
  .inline-story {
    display: none;
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: 20px;
    padding: 24px;
  }
  .columns {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 24px;
    align-items: start;
  }
  .nothing {
    margin: 0;
    font-size: var(--mc-small-12);
  }
  .stamp {
    position: absolute;
    top: 16px;
    left: 16px;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  /* The entrance (#1680): the result slams down, the closing line pops, then the heroes' columns, one every 90ms. */
  :host([entering]) {
    --mc-bubble-pop: mc-bubble-pop 380ms 320ms ease-out both;
    --mc-enter-row: mc-enter 220ms ease-out both;
    --mc-enter-row-delay: 480ms;
    --mc-enter-step-ms: 90ms;
    --mc-enter-mark: mc-enter-stamp 320ms ease-out both;
  }
  :host([entering]) .stamp > * {
    animation: mc-enter-stamp 420ms ease-out both;
  }
  :host([entering]) .stamp > :nth-child(2) {
    animation-delay: 200ms;
  }
  :host([entering]) mc-aftermath-picker {
    animation: mc-enter 240ms 480ms ease-out both;
  }
  /* The log after it, a box every 130ms, its numbers counting up; the way on beats once when all of it is there. */
  :host([entering="log"]) {
    --mc-enter-cta: mc-enter-pulse 400ms 1700ms ease-in-out;
  }
  :host([entering="log"]) mc-aftermath-recap {
    --mc-enter-row-delay: 620ms;
    --mc-enter-step-ms: 130ms;
    --mc-count-up: mc-count-up 600ms ease-out both;
    --mc-count-hide: 0;
  }
  :host([entering="comic"]) {
    --mc-enter-row-delay: 200ms;
    --mc-enter-step-ms: 160ms;
  }
  mc-campaign-status {
    position: relative;
    margin: auto;
    color: var(--mc-text-paper);
  }
  mc-aftermath-comic {
    position: relative;
  }
  :host([phone]) .main {
    display: block;
    padding-top: 62px;
  }
  :host([phone]) .main,
  :host([phone]) .right {
    display: flex;
    flex-direction: column;
    flex: 1 1 0;
  }
  :host([phone]) .story {
    display: none;
  }
  :host([phone]) .inline-story {
    display: flex;
    min-height: 110px;
    margin-bottom: 10px;
  }
  :host([phone]) .content {
    padding: 16px;
  }
  :host([phone]) .columns {
    grid-template-columns: minmax(0, 1fr);
    gap: 22px;
  }
  /* A phone held sideways (#1682): the story panel would fill the screen and the moment would play unseen under it. */
  @media (max-height: 500px) {
    :host([phone]) .scroll.with-moment {
      display: flex;
      flex-direction: column;
    }
    :host([phone]) .scroll.with-moment > * {
      flex-shrink: 0;
    }
    :host([phone]) .with-moment .inline-story {
      order: 1;
    }
  }
`;
