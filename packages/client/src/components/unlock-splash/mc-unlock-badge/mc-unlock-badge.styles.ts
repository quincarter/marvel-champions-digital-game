import { css } from "lit";

export const McUnlockBadgeStyles = css`
  :host {
    display: inline-block;
    max-width: 100%;
    opacity: 0;
    transform: scale(2.4) rotate(-14deg);
    transition:
      opacity 180ms ease-out,
      transform 420ms cubic-bezier(0.2, 1.6, 0.4, 1);
  }
  :host([shown]) {
    opacity: 1;
    transform: rotate(-2.5deg);
  }
  :host([kind="points"][shown]) {
    transform: rotate(2deg);
  }
  .plate {
    display: block;
    padding: 6px 18px 4px;
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    border: 4px solid var(--mc-line-ink-on-hue);
    box-shadow: 5px 5px 0 var(--mc-fill-ink);
    font-family: var(--mc-font-display);
    font-size: 30px;
    line-height: 1.05;
    letter-spacing: 1px;
    text-transform: uppercase;
    overflow-wrap: anywhere;
  }
  :host([kind="points"]) .plate {
    background: var(--mc-fill-ink);
    color: var(--mc-text-caution);
  }
  :host([calm]) {
    transition: none !important;
  }
  @container mc-screen ((max-width: 520px) or (max-height: 520px)) {
    .plate {
      font-size: 22px;
      padding: 4px 12px 2px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :host {
      transition: none !important;
    }
  }
`;
