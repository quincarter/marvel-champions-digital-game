import { css } from "lit";

export const McPackLinkStyles = css`
  :host {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    min-height: 44px;
    box-sizing: border-box;
    padding: 2px 8px 2px 2px;
    background: var(--mc-fill-paper);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .picture {
    position: relative;
    flex: none;
    width: 28px;
    aspect-ratio: 5 / 7;
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  /* The name wraps onto up to three lines (a fourth is cut) rather than losing its tail on a single one. */
  .name {
    min-width: 0;
    overflow: hidden;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    line-height: 1.2;
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 0.6px;
  }
`;
