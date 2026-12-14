import { css } from "lit";

export const McLobbyBrandStyles = css`
  :host {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }
  .tile {
    flex: none;
    box-sizing: border-box;
    width: var(--mc-lobby-logo-size, 72px);
    height: var(--mc-lobby-logo-size, 72px);
    /* Paper behind it, so a logo that is dark or see-through reads on the dark bar. */
    background: var(--mc-fill-paper);
    border: 2px solid var(--mc-line-ink);
    overflow: hidden;
  }
  .logo {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    opacity: 0;
    transition: opacity 0.2s ease-out;
  }
  .logo[data-ready] {
    opacity: 1;
  }
  .logo[data-still] {
    transition: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .logo {
      transition: none;
    }
  }
  /* Two lines, so a long name still says most of itself on a phone. */
  .name {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    flex: var(--mc-lobby-name-grow, 0) 1 auto;
    min-width: 0;
    font-family: var(--mc-font-display);
    font-size: var(--mc-lobby-name-size, 24px);
    line-height: 1.1;
    letter-spacing: 1px;
    color: var(--mc-text-paper);
    overflow: hidden;
    overflow-wrap: anywhere;
  }
  .toggle {
    flex: none;
    width: 140px;
    --mc-lobby-button-height: 32px;
  }
  .toggle.alone {
    width: 230px;
  }
`;
