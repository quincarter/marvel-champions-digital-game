import { css } from "lit";

/**
 * The strip's height is `--mc-media-strip-height`, and the host takes it from the strip, which the mounting code reserves
 * above the page. The strip is mounted on `body`, outside the client's `mc-screen` containers, so its host is that
 * container for its own words: the screen it is drawn across is its own width.
 */
export const McMediaStripStyles = css`
  :host {
    display: block;
    container: mc-screen / inline-size;
    pointer-events: none;
    user-select: none;
  }
  :host([hidden]) {
    display: none;
  }
  /* Docked: along the top of the window, inside the safe area, over the page outlet's reserved band. */
  :host([docked]) {
    position: fixed;
    top: env(safe-area-inset-top, 0px);
    right: env(safe-area-inset-right, 0px);
    left: env(safe-area-inset-left, 0px);
    z-index: 1;
  }
  .strip {
    position: relative;
    display: flex;
    align-items: center;
    gap: 12px;
    box-sizing: border-box;
    height: var(--mc-media-strip-height, 48px);
    padding: 0 16px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-body);
  }
  .pct {
    flex: none;
    min-width: 44px;
    font-family: var(--mc-font-display);
    font-size: 20px;
    letter-spacing: 1px;
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .heading {
    font-size: var(--mc-small-12);
    font-weight: 800;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .detail {
    font-size: var(--mc-small-11);
    opacity: 0.75;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .bar {
    position: absolute;
    left: 0;
    bottom: 0;
    height: 3px;
    width: var(--mc-strip-done, 0%);
    background: var(--mc-fill-red);
  }
  @container mc-screen (max-width: 480px) {
    .strip {
      height: var(--mc-media-strip-height, 44px);
    }
  }
`;
