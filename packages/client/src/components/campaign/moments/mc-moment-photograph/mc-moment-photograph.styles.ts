import { css } from "lit";

/** The photograph beside its words, so both show on a short screen; only the scratches draw and the picture tilts. */
export const McMomentPhotographStyles = css`
  section {
    display: grid;
    grid-template-columns: clamp(108px, 38cqw, 196px) minmax(0, 1fr);
    gap: 14px;
    align-items: start;
    padding: 12px;
    /* The Morlocks' tunnel: courses of brick in the dark, a lamp over the print. */
    background-color: var(--mc-fill-ink);
    background-image:
      radial-gradient(
        120% 140% at 12% 0%,
        color-mix(in srgb, var(--mc-fill-caution) 16%, transparent),
        transparent 60%
      ),
      repeating-linear-gradient(0deg, var(--mc-fill-void) 0 2px, transparent 2px 22px),
      repeating-linear-gradient(90deg, var(--mc-fill-void) 0 2px, transparent 2px 48px),
      linear-gradient(
        color-mix(in srgb, var(--mc-line-paper) 7%, transparent),
        color-mix(in srgb, var(--mc-line-paper) 7%, transparent)
      );
  }
  .frame h2 {
    padding: 0;
    margin-bottom: 4px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 22px;
    line-height: 1.1;
    letter-spacing: 1px;
    color: var(--mc-text-caution);
  }
  .frame .summary {
    padding: 0;
    font-size: 14px;
    line-height: 1.3;
  }
  .note {
    margin-top: 6px;
    font-size: 13px;
    line-height: 1.35;
  }
  /* The paper print: a wide foot to write on. */
  .photo {
    position: relative;
    margin-top: 4px;
    padding: 6px 6px 8px;
    background: var(--mc-text-paper);
    color: var(--mc-text-ink-on-hue);
    box-shadow: 3px 4px 0 var(--mc-line-void);
    rotate: -2deg;
  }
  /* Held to the wall by a strip of tape. */
  .photo::before {
    content: "";
    position: absolute;
    z-index: 2;
    top: -8px;
    left: 32%;
    width: 36%;
    height: 15px;
    background: color-mix(
      in srgb,
      var(--mc-fill-caution) 38%,
      color-mix(in srgb, var(--mc-line-paper) 62%, transparent)
    );
    opacity: 0.85;
    rotate: 3deg;
  }
  .words {
    align-self: center;
    text-shadow: 1px 1px 0 var(--mc-line-void);
  }
  .print {
    position: relative;
    aspect-ratio: 1;
    overflow: hidden;
    background: var(--mc-fill-spent);
  }
  /* A card scan is 622 by 900; this shows the middle of its art, clear of the printed numbers and of
     the name banner the Spanish scan carries across its top, faded to an old print. */
  .card {
    position: absolute;
    width: 190%;
    aspect-ratio: 622 / 900;
    left: -53%;
    top: -36%;
    filter: sepia(0.55) contrast(0.92) brightness(0.95);
  }
  /* The corners worn brown. */
  .print::after {
    content: "";
    position: absolute;
    inset: 0;
    box-shadow: inset 0 0 22px 6px color-mix(in srgb, var(--mc-fill-void) 55%, transparent);
    pointer-events: none;
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 1;
    pointer-events: none;
  }
  path {
    fill: none;
    vector-effect: non-scaling-stroke;
    stroke-linecap: round;
  }
  .crease {
    stroke: color-mix(in srgb, var(--mc-line-paper) 45%, transparent);
    stroke-width: 1px;
  }
  .scratch {
    stroke: var(--mc-text-paper);
    stroke-width: 3px;
    filter: drop-shadow(1px 1px 0 var(--mc-line-void));
  }
  .caption {
    margin-top: 6px;
    font-family: var(--mc-font-display);
    font-size: 17px;
    line-height: 1.05;
    letter-spacing: 0.5px;
    text-align: center;
  }
  .tallies {
    display: flex;
    justify-content: center;
    gap: 6px;
    margin-top: 4px;
  }
  .tally {
    width: 3px;
    height: 16px;
    background: var(--mc-text-ink-on-hue);
    rotate: 12deg;
  }

  /* With room across, the print is bigger and the words are set to be read from across it. */
  @container (min-width: 600px) {
    section {
      grid-template-columns: clamp(196px, 30cqw, 240px) minmax(0, 1fr);
      gap: 28px;
      padding: 18px 22px;
    }
    .frame h2 {
      font-size: 34px;
    }
    .frame .summary {
      font-size: 24px;
    }
    .note {
      margin-top: 12px;
      font-size: 16px;
    }
    .caption {
      font-size: 21px;
    }
  }

  /* A phone held sideways: a smaller print, so all of it shows above the Briefing's buttons. */
  @container mc-screen (max-height: 500px) {
    section {
      grid-template-columns: clamp(96px, 28cqh, 140px) minmax(0, 1fr);
      gap: 14px;
      padding: 8px 10px;
    }
    .frame h2 {
      font-size: 22px;
    }
    .frame .summary {
      font-size: 15px;
    }
    .note {
      margin-top: 6px;
      font-size: 13px;
    }
    .photo {
      padding: 4px 4px 3px;
    }
    .caption {
      margin-top: 2px;
      font-size: 14px;
    }
    .tallies {
      margin-top: 1px;
    }
    .tally {
      height: 11px;
    }
  }

  /* The print falls onto its place and swings once about the tape. */
  @keyframes mc-photo-drop {
    from {
      opacity: 0;
      translate: 0 -46px;
      rotate: -13deg;
      scale: 1.12;
    }
    40% {
      opacity: 1;
      translate: 0 0;
      rotate: 4deg;
      scale: 1;
    }
    65% {
      rotate: -5deg;
    }
    85% {
      rotate: -0.5deg;
    }
  }
  @keyframes mc-photo-tape {
    from {
      opacity: 0;
      scale: 1.8;
    }
    70% {
      opacity: 1;
      scale: 0.92;
    }
  }
  /* Drawn end to end: the dash is the whole path (pathLength 1). */
  @keyframes mc-photo-scratch {
    from {
      stroke-dashoffset: 1;
      opacity: 0;
    }
    5% {
      opacity: 1;
    }
  }
  @keyframes mc-photo-tally {
    from {
      scale: 1 0;
    }
  }
  :host([entering]) .photo {
    transform-origin: 50% 0;
    animation: mc-photo-drop 700ms ease-out both;
  }
  :host([entering]) .photo::before {
    animation: mc-photo-tape 220ms 520ms ease-in both;
  }
  :host([entering]) .scratch[data-fresh] {
    stroke-dasharray: 1 1;
    stroke-dashoffset: 0;
    animation: mc-photo-scratch 220ms calc(760ms + var(--i, 0) * var(--step, 0ms)) ease-in both;
  }
  :host([entering]) .tally {
    transform-origin: 50% 0;
    animation: mc-photo-tally 160ms calc(1150ms + var(--i, 0) * 130ms) ease-out both;
  }
`;
