import { css } from "lit";

export const McPackLinkStyles = css`
  :host {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    min-height: 44px;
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
  .name {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 0.6px;
  }
`;
