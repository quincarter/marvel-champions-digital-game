import { css } from "lit";

/**
 * The shelf: the heading and a grid of tiles. Every slotted tile starts hidden and low, and rises into place when the shelf is
 * `shown`, each a beat after the one before it (the stagger is per child position, so it stays in step with the row).
 */
export const McUnlockShelfStyles = css`
  :host {
    --tile-min: 112px;
    display: block;
    min-width: 0;
    opacity: 0;
    transition: opacity 250ms;
  }
  :host([variant="wide"]) {
    --tile-min: 170px;
  }
  :host([shown]) {
    opacity: 1;
  }
  .label {
    display: inline-block;
    margin: 0 0 14px;
    padding: 2px 12px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-caution);
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 22px;
    letter-spacing: 1.5px;
    transform: rotate(-1.5deg);
  }
  .row {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--tile-min), 1fr));
    gap: 18px 14px;
    padding-right: 6px;
  }
  ::slotted(*) {
    opacity: 0;
    transform: translateY(34px) scale(0.8);
    transition:
      opacity 320ms ease-out,
      transform 480ms cubic-bezier(0.2, 1.5, 0.4, 1);
  }
  :host([shown]) ::slotted(*) {
    opacity: 1;
    transform: none;
  }
  :host([calm]),
  :host([calm]) ::slotted(*) {
    transition: none !important;
  }
  ::slotted(:nth-child(1)) {
    transition-delay: 0ms;
  }
  ::slotted(:nth-child(2)) {
    transition-delay: 90ms;
  }
  ::slotted(:nth-child(3)) {
    transition-delay: 180ms;
  }
  ::slotted(:nth-child(4)) {
    transition-delay: 270ms;
  }
  ::slotted(:nth-child(5)) {
    transition-delay: 360ms;
  }
  ::slotted(:nth-child(6)) {
    transition-delay: 450ms;
  }
  ::slotted(:nth-child(7)) {
    transition-delay: 540ms;
  }
  ::slotted(:nth-child(8)) {
    transition-delay: 630ms;
  }
  ::slotted(:nth-child(9)) {
    transition-delay: 720ms;
  }
  ::slotted(:nth-child(10)) {
    transition-delay: 810ms;
  }
  ::slotted(:nth-child(11)) {
    transition-delay: 900ms;
  }
  ::slotted(:nth-child(12)) {
    transition-delay: 990ms;
  }
  ::slotted(:nth-child(13)) {
    transition-delay: 1080ms;
  }
  ::slotted(:nth-child(14)) {
    transition-delay: 1170ms;
  }
  ::slotted(:nth-child(15)) {
    transition-delay: 1260ms;
  }
  ::slotted(:nth-child(16)) {
    transition-delay: 1350ms;
  }
  ::slotted(:nth-child(n + 17)) {
    transition-delay: 1400ms;
  }
  @container mc-screen (min-width: 1200px) and (min-height: 1000px) {
    :host {
      --tile-min: 132px;
    }
    :host([variant="wide"]) {
      --tile-min: 210px;
    }
  }
  @container mc-screen (max-width: 1180px) {
    :host {
      --tile-min: 100px;
    }
    :host([variant="wide"]) {
      --tile-min: 150px;
    }
  }
  @container mc-screen (max-width: 520px) {
    :host {
      --tile-min: 92px;
    }
    :host([variant="wide"]) {
      --tile-min: 140px;
    }
    .row {
      gap: 14px 10px;
    }
  }
  @container mc-screen (max-height: 520px) {
    :host {
      --tile-min: 88px;
    }
    :host([variant="wide"]) {
      --tile-min: 130px;
    }
    .label {
      margin-bottom: 8px;
      font-size: 18px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :host,
    ::slotted(*) {
      transition: none !important;
    }
  }
`;
