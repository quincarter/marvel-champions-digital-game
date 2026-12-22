import { css } from "lit";

export const McMediaFrameStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    height: 100%;
    color: var(--mc-text-ink);
    background-color: var(--mc-fill-paper);
    background-image: radial-gradient(color-mix(in srgb, var(--mc-fill-ink) 10%, transparent) 1px, transparent 1px);
    background-size: 6px 6px;
  }
  .bar {
    flex: none;
    display: flex;
    align-items: center;
    box-sizing: border-box;
    min-height: 44px;
    /* Below the dark mode tab while the title would run under it (McMediaFrame). */
    padding: var(--mc-media-drop, 0px) 16px 0;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-display);
    font-size: 22px;
    letter-spacing: 2px;
  }
  .panel {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    background: var(--mc-fill-paper);
  }
  .body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .foot {
    flex: none;
  }
  /* A tablet or a desktop: the steps sit in a boxed panel, as the mockups draw them. */
  @container mc-screen (min-width: 640px) and (min-height: 560px) {
    .panel {
      flex: 0 1 auto;
      width: min(var(--mc-media-panel, 620px), calc(100% - 48px));
      max-height: calc(100% - 44px - 48px);
      margin: 24px auto;
      border: 3px solid var(--mc-line-ink);
    }
  }
`;
