import { css } from "lit";

/**
 * Newsprint: paper and ink that stay so in dark mode, a red flash, halftone dots over the photo. It sizes to its own
 * width, so the picture stands beside the deck where there is room, and nothing scrolls sideways.
 */
export const McMomentFrontPageStyles = css`
  :host {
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
  /* Narrow: the picture beside the deck, the other cases and the rules line across the page under them. */
  .body {
    display: grid;
    grid-template-columns: minmax(96px, 36%) minmax(0, 1fr);
    grid-template-areas:
      "photo deck"
      "stories stories"
      "note note";
    column-gap: 10px;
    align-items: start;
    padding-top: 8px;
  }
  figure {
    grid-area: photo;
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
    grid-area: deck;
    font-weight: 800;
    font-size: clamp(15px, 4.4cqi, 22px);
    line-height: 1.3;
  }
  .stories {
    grid-area: stories;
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
    grid-area: note;
    padding-top: 8px;
    font-size: 12px;
    line-height: 1.4;
    font-weight: 800;
  }
  /* Wide: the picture is a column as tall as everything printed beside it. */
  @container (min-width: 480px) {
    .body {
      grid-template-columns: minmax(0, 42%) minmax(0, 1fr);
      grid-template-rows: auto auto 1fr;
      grid-template-areas:
        "photo deck"
        "photo stories"
        "photo note";
      column-gap: 14px;
      align-items: stretch;
    }
    figure {
      display: flex;
      flex-direction: column;
    }
    .photo {
      flex: 1;
      aspect-ratio: auto;
      min-height: 230px;
    }
    /* The picture takes the column's height without adding its own to it. */
    .photo mc-picture-tile {
      position: absolute;
      inset: 0;
    }
    .note {
      align-self: end;
    }
    ul {
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    }
    /* A first case has nothing else to print: the deck is set large beside the picture. */
    .body[data-bare] {
      grid-template-rows: 1fr auto;
      grid-template-areas:
        "photo deck"
        "photo note";
    }
    .body[data-bare] .deck {
      align-self: center;
      font-size: clamp(22px, 5cqi, 36px);
    }
  }
  /* Compact: the whole page in about half the height, whatever its width. */
  :host([compact]) .paper {
    padding: 6px 10px 8px;
  }
  :host([compact]) h2 {
    padding-top: 0;
    font-size: clamp(24px, 8cqi, 38px);
  }
  :host([compact]) .flash {
    font-size: 13px;
    padding: 0 6px;
  }
  :host([compact]) .edition {
    padding: 1px 0;
    font-size: 10px;
  }
  :host([compact]) .headline {
    padding: 4px 0;
    font-size: clamp(22px, 7.5cqi, 34px);
  }
  :host([compact]) .body {
    grid-template-columns: 92px minmax(0, 1fr);
    grid-template-rows: none;
    grid-template-areas:
      "photo deck"
      "stories stories"
      "note note";
    column-gap: 10px;
    align-items: start;
    padding-top: 6px;
  }
  :host([compact]) figure {
    display: block;
  }
  :host([compact]) .photo {
    aspect-ratio: 1;
    min-height: 0;
  }
  :host([compact]) .deck {
    align-self: center;
    font-size: clamp(14px, 4cqi, 18px);
  }
  :host([compact]) .stories {
    margin-top: 6px;
  }
  :host([compact]) .stories-title {
    font-size: 14px;
  }
  :host([compact]) ul {
    grid-template-columns: repeat(auto-fit, minmax(104px, 1fr));
    gap: 0 8px;
  }
  :host([compact]) li {
    padding: 3px 0;
  }
  :host([compact]) h4 {
    font-size: 14px;
  }
  :host([compact]) li p {
    padding-top: 1px;
  }
  /* The stamp says it; the sentence stays for a screen reader. */
  :host([compact]) li .text {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  :host([compact]) li {
    position: relative;
  }
  :host([compact]) .note {
    padding-top: 6px;
  }
  /* The story is under the masthead on a short screen, so the headline is what shows first. */
  @container mc-screen (max-height: 500px) {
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
    .body {
      grid-template-columns: 130px minmax(0, 1fr);
    }
    .photo {
      min-height: 110px;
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
