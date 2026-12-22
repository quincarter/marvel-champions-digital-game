import { css } from "lit";

export const McChatLinesStyles = css`
  :host {
    position: relative;
    display: block;
    min-height: 0;
  }
  .list {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-right: 4px;
  }
  .line {
    padding: 4px 8px;
    border: 1px solid color-mix(in srgb, var(--mc-line-ink) 35%, transparent);
    font-size: 13px;
    line-height: 1.3;
    overflow-wrap: anywhere;
    /* Ctrl+C on a selection keeps working; a touch hold opens our sheet, not iOS's callout. */
    user-select: text;
    -webkit-touch-callout: none;
  }
  .line[data-mine] {
    border: 2px solid var(--mc-line-ink);
    font-weight: 700;
  }
  .line[data-server] {
    border-color: var(--mc-line-ink);
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
  }
  .status {
    position: absolute;
    left: 50%;
    bottom: 6px;
    transform: translateX(-50%);
    padding: 4px 12px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-size: 13px;
    pointer-events: none;
    opacity: 0;
    transition: opacity 200ms ease;
  }
  .status[data-show] {
    opacity: 1;
  }
  .scratch {
    position: fixed;
    left: -9999px;
    top: 0;
    opacity: 0;
  }
  @media (prefers-reduced-motion: reduce) {
    .status {
      transition: none;
    }
  }
  .empty {
    padding: 4px 2px;
    font-size: 13px;
    opacity: 0.75;
  }
`;
