import { css } from "lit";

/** The menu pages' shared frame: the bar's 60px and paper rule, and one body that scrolls (or hands scrolling to its content). */
export const McSettingsShellStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    color: var(--mc-text-paper);
    --shell-gutter: 24px;
  }
  :host([compact]) {
    --shell-gutter: 16px;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  .bar {
    flex: none;
    --mc-top-bar-height: 60px;
    border-bottom: 2px solid color-mix(in srgb, var(--mc-fill-paper) 40%, transparent);
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: var(--shell-pad-top, 16px) var(--shell-gutter) var(--shell-gutter);
  }
  :host([fixed]) .body {
    overflow: visible;
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: var(--shell-gap, 16px);
    width: 100%;
    max-width: var(--shell-column, 760px);
    margin: 0 auto;
  }
  :host([fixed]) .content {
    height: 100%;
  }
  /* A short screen (a phone held sideways, issue #1336) has no room for a list under the fixed rows: the body scrolls as a
     whole there, and the content takes the height it needs. */
  @container mc-screen (max-height: 560px) {
    :host([fixed]) .body {
      overflow-y: auto;
    }
    :host([fixed]) .content {
      height: auto;
    }
  }
  /* The page look (Settings): a framed page over the dimmed table, under an ink bar and its tabs. */
  :host([look="page"]) {
    --shell-gutter: 34px;
    --mc-dialog-scrim: 85;
    --mc-overlay-margin: 30px;
    --mc-top-bar-title-size: 38px;
    --mc-top-bar-pad: 34px;
  }
  :host([look="page"][compact]) {
    --shell-gutter: 14px;
    --mc-overlay-margin: 0;
    --mc-overlay-border: 0;
    --mc-top-bar-title-size: 28px;
    --mc-top-bar-pad: 14px;
  }
  :host([look="page"]) .bar {
    --mc-top-bar-height: 76px;
    border-bottom: 0;
  }
  :host([look="page"][compact]) .bar {
    --mc-top-bar-height: 60px;
  }
  /* As wide with its key beside the word as without: a finger down puts the keys away, and what is left of Close must not
     move out from under it. */
  .close {
    --mc-button-size: 14.5px;
    min-width: 184px;
  }
  :host([compact]) .close {
    min-width: 112px;
  }
  :host([look="page"]) .body {
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    scrollbar-color: var(--mc-line-ink) transparent;
  }
  @container mc-screen (max-width: 1100px) {
    :host([look="page"]:not([compact])) {
      --mc-overlay-margin: 16px;
    }
  }
  @container mc-screen (max-height: 560px) {
    :host([look="page"][compact]) .bar {
      --mc-top-bar-height: 48px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    * {
      transition: none !important;
      animation: none !important;
    }
  }
`;
