import { css } from "lit";

export const McContextMenuStyles = css`
  :host {
    display: contents;
  }
  .layer {
    position: fixed;
    inset: 0;
    width: auto;
    height: auto;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    overflow: visible;
    background: transparent;
    color: inherit;
    z-index: 2147483000;
    display: none;
    pointer-events: none;
  }
  .layer[data-open] {
    display: block;
  }
  .layer[data-sheet] {
    pointer-events: auto;
    background: color-mix(in srgb, var(--mc-fill-void) 55%, transparent);
  }
  .menu {
    position: absolute;
    left: var(--menu-x, 0px);
    top: var(--menu-y, 0px);
    pointer-events: auto;
    box-sizing: border-box;
    min-width: 140px;
    max-width: min(280px, calc(100vw / var(--menu-scale, 1) - 8px));
    padding: 4px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
    box-shadow: 0 6px 18px color-mix(in srgb, var(--mc-fill-void) 45%, transparent);
    font-family: var(--mc-font-body);
    font-size: 14px;
  }
  .layer[data-sheet] .menu {
    left: 0;
    right: 0;
    top: auto;
    bottom: 0;
    max-width: none;
    padding: 8px 8px calc(8px + env(safe-area-inset-bottom, 0px));
    gap: 4px;
    border-width: 2px 0 0;
    animation: mc-sheet-up 160ms ease-out;
  }
  .item {
    min-height: 36px;
    padding: 6px 12px;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    touch-action: manipulation;
  }
  @media (pointer: coarse) {
    .item {
      min-height: 44px;
    }
  }
  @container mc-screen (max-width: 900px) {
    .item {
      min-height: 44px;
    }
  }
  .layer[data-sheet] .item {
    min-height: 48px;
    font-size: 15px;
    text-align: center;
  }
  .item.cancel {
    border: 2px solid var(--mc-line-ink);
    font-weight: 700;
  }
  .item:hover:not(:disabled),
  .item:focus-visible {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    outline: none;
  }
  .item:disabled {
    opacity: 0.5;
    cursor: default;
  }
  @keyframes mc-sheet-up {
    from {
      transform: translateY(100%);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .layer[data-sheet] .menu {
      animation: none;
    }
  }
`;
