import { css } from "lit";

/** The page shakes, tears at 250ms, is apart by 750ms and clears from 1150ms to 1450ms. */
export const McRewindTearStyles = css`
  :host {
    position: absolute;
    inset: 0;
    z-index: 2;
    overflow: hidden;
    animation: clear 300ms 1150ms ease-in both;
  }
  @keyframes clear {
    to {
      opacity: 0;
      visibility: hidden;
    }
  }
  @keyframes come-through {
    from {
      opacity: 0;
      transform: scale(0.55);
    }
    30% {
      opacity: 1;
    }
    70% {
      transform: scale(1.06);
    }
  }
  @keyframes shake {
    25% {
      transform: translateX(-6px);
    }
    75% {
      transform: translateX(6px);
    }
  }
  @keyframes tear-left {
    30% {
      transform: translateX(-3%) rotate(-1deg);
    }
    to {
      transform: translateX(-64%) rotate(-9deg);
    }
  }
  @keyframes tear-right {
    30% {
      transform: translateX(3%) rotate(1deg);
    }
    to {
      transform: translateX(64%) rotate(9deg);
    }
  }
  .behind,
  .rays,
  .villain,
  .half,
  .print,
  .print mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .behind {
    background: var(--mc-fill-caution);
  }
  .rays {
    background: repeating-conic-gradient(from 4deg at 50% 45%, var(--mc-fill-red) 0 9deg, transparent 9deg 18deg);
  }
  .villain {
    animation: come-through 560ms 300ms ease-out both;
  }
  .half {
    background: var(--mc-line-paper);
  }
  .left {
    transform-origin: 0 100%;
    animation:
      shake 90ms linear 2,
      tear-left 500ms 250ms ease-in both;
  }
  .right {
    transform-origin: 100% 100%;
    animation:
      shake 90ms linear 2,
      tear-right 500ms 250ms ease-in both;
  }
  .print {
    background: var(--mc-fill-ink);
    filter: grayscale(1) contrast(1.25);
  }
  /* The print's dots. */
  .print::after {
    content: "";
    position: absolute;
    inset: 0;
    background: radial-gradient(color-mix(in srgb, var(--mc-fill-ink) 45%, transparent) 1px, transparent 1.4px) 0 0 /
      5px 5px;
  }
`;
