import { css } from "lit";

/**
 * Newsprint: paper and ink that stay so in dark mode, a red flash, halftone dots over the photo. It sizes to its own
 * width, so the picture stands beside the deck where there is room, and nothing scrolls sideways.
 */
export const McMomentFrontPageStyles = css`
  :host {
    display: block;
    min-width: 0;
    container-type: inline-size;
    font-family: var(--mc-font-body);
    color: var(--mc-fill-ink);
  }
  section {
    margin: 0 5px 5px 0;
    overflow: hidden;
  }
  .paper {
    padding: 10px 12px 12px;
    border: 3px solid var(--mc-line-void);
    background: radial-gradient(color-mix(in srgb, var(--mc-fill-ink) 9%, transparent) 1px, transparent 1.3px) 0 0 / 6px
      6px var(--mc-text-paper);
  }
  header {
    position: relative;
    text-align: center;
    border-bottom: 4px double var(--mc-fill-ink);
  }
  h2,
  h3,
  h4,
  p,
  figure {
    margin: 0;
    overflow-wrap: anywhere;
  }
  h2,
  h3,
  h4,
  .stories-title,
  .flash {
    font-family: var(--mc-font-display);
    font-weight: 400;
    text-transform: uppercase;
  }
  h2 {
    padding-top: 20px;
    font-size: clamp(30px, 11cqi, 62px);
    line-height: 1;
    letter-spacing: 2px;
  }
  .flash {
    position: absolute;
    top: 0;
    left: 0;
    padding: 1px 10px;
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    font-size: 17px;
    transform: rotate(-4deg);
  }
  .edition {
    padding: 2px 0 3px;
    border-top: 1px solid var(--mc-fill-ink);
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1px;
    text-transform: uppercase;
  }
  .headline {
    padding: 8px 0;
    border-bottom: 2px solid var(--mc-fill-ink);
    font-size: clamp(28px, 9cqi, 54px);
    line-height: 1.02;
    letter-spacing: 1px;
    text-align: center;
    color: var(--mc-fill-red-deep);
  }
  .lead {
    display: grid;
    grid-template-columns: minmax(96px, 36%) minmax(0, 1fr);
    gap: 10px;
    align-items: start;
    padding-top: 8px;
  }
  .photo {
    position: relative;
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    overflow: hidden;
    border: 2px solid var(--mc-fill-ink);
    background: var(--mc-fill-caution);
  }
  .photo mc-picture-tile {
    width: 100%;
    height: 100%;
    filter: grayscale(1) contrast(1.35);
    mix-blend-mode: multiply;
  }
  .photo::after {
    content: "";
    position: absolute;
    inset: 0;
    background: radial-gradient(color-mix(in srgb, var(--mc-fill-ink) 55%, transparent) 1px, transparent 1.6px) 0 0 /
      4px 4px;
    mix-blend-mode: multiply;
    pointer-events: none;
  }
  .initial {
    font-family: var(--mc-font-display);
    font-size: 48px;
  }
  figcaption {
    padding-top: 3px;
    font-size: 11px;
    font-style: italic;
  }
  .deck {
    font-weight: 800;
    font-size: clamp(15px, 4.4cqi, 22px);
    line-height: 1.3;
  }
  .stories {
    margin-top: 10px;
    border-top: 4px double var(--mc-fill-ink);
  }
  .stories-title {
    padding-top: 4px;
    font-size: 16px;
    letter-spacing: 1px;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 0 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    padding: 5px 0;
    border-bottom: 1px solid color-mix(in srgb, var(--mc-fill-ink) 35%, transparent);
  }
  h4 {
    font-size: 17px;
    line-height: 1.1;
  }
  li p {
    padding-top: 3px;
    font-size: 12px;
    line-height: 1.4;
  }
  .note {
    padding-top: 8px;
    font-size: 12px;
    line-height: 1.4;
    font-weight: 800;
  }
  /* The story is under the masthead on a short screen, so the headline is what shows first. */
  @media (max-height: 500px) {
    h2 {
      padding-top: 0;
      font-size: 28px;
    }
    .edition {
      display: none;
    }
    .headline {
      padding: 4px 0;
      font-size: 30px;
    }
    .lead {
      grid-template-columns: 110px minmax(0, 1fr);
    }
    .photo {
      max-width: 110px;
    }
  }

  /* The spinning paper lands, then the headline stamps and the picture develops. */
  @keyframes mc-front-spin {
    from {
      opacity: 0;
      transform: scale(0.15) rotate(-720deg);
    }
  }
  @keyframes mc-front-develop {
    from {
      opacity: 0;
    }
  }
  :host([entering]) .paper {
    animation: mc-front-spin 800ms ease-out both;
  }
  :host([entering]) .headline {
    animation: mc-enter-stamp 360ms 850ms ease-out both;
  }
  :host([entering]) .flash {
    animation: mc-enter-stamp 360ms 1150ms ease-out both;
  }
  :host([entering]) .photo mc-picture-tile {
    animation: mc-front-develop 600ms 1100ms ease-in both;
  }
  :host([entering]) {
    --mc-enter-row: mc-enter 220ms ease-out both;
    --mc-enter-row-delay: 1400ms;
    --mc-enter-step-ms: 120ms;
  }
`;
