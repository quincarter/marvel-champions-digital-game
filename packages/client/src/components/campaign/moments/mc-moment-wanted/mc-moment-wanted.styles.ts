import { css } from "lit";

/**
 * Posters on brick, five and the team in one row from a phone's width up, so the whole wall shows on a short screen. Sizes
 * follow the element's own width; only transform and opacity move.
 */
export const McMomentWantedStyles = css`
  section {
    --poster: clamp(44px, 14.2cqw, 132px);
    background: var(--mc-fill-ink);
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    column-gap: 12px;
    padding: 6px 10px;
  }
  .frame h2 {
    padding: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 22px;
    letter-spacing: 1px;
    color: var(--mc-text-caution);
  }
  .frame .summary {
    padding: 0;
    font-weight: 800;
    font-size: 13px;
  }
  /* Brick: courses of mortar, and the joints of every other course set off by half a brick. */
  .wall {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-evenly;
    align-items: flex-start;
    gap: 8px 3px;
    padding: 12px 4px 10px;
    border-block: 2px solid var(--mc-line-void);
    background-color: color-mix(in srgb, var(--mc-fill-red-deep) 62%, var(--mc-fill-void));
    background-image:
      repeating-linear-gradient(0deg, var(--mc-fill-void) 0 2px, transparent 2px 16px),
      repeating-linear-gradient(90deg, var(--mc-fill-void) 0 2px, transparent 2px 34px);
  }
  .poster {
    position: relative;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    width: var(--poster);
    padding: 3px 3px 4px;
    background: var(--mc-text-paper);
    color: var(--mc-text-ink-on-hue);
    box-shadow: 2px 3px 0 var(--mc-line-void);
    rotate: -1.5deg;
  }
  .poster:nth-child(even) {
    rotate: 1.8deg;
  }
  .photo {
    position: relative;
    aspect-ratio: 1;
    overflow: hidden;
    background: var(--mc-fill-spent);
  }
  /* A card scan is 622 by 900; this shows the square of its art. */
  .card {
    position: absolute;
    width: 143%;
    aspect-ratio: 622 / 900;
    left: -36%;
    top: -22%;
  }
  .poster[data-state="taken"] .photo {
    filter: grayscale(1) contrast(1.1) brightness(0.75);
  }
  /* Not in the log at all: a bleached sheet, and a pencilled mark where the others are printed. */
  .poster[data-state="missing"] {
    background: color-mix(in srgb, var(--mc-text-paper) 62%, var(--mc-fill-spent));
  }
  .poster[data-state="missing"] .photo {
    filter: grayscale(1) brightness(1.35) contrast(0.55);
    opacity: 0.55;
  }
  .name {
    margin-top: 2px;
    font-family: var(--mc-font-display);
    font-size: clamp(9px, calc(var(--poster) * 0.18), 20px);
    line-height: 1.1;
    text-align: center;
    overflow-wrap: anywhere;
    min-height: 2.2em;
  }
  .stamp {
    position: absolute;
    pointer-events: none;
    left: -2px;
    right: -2px;
    top: calc(var(--poster) * 0.52);
    padding: 1px 0;
    border: 2px solid var(--mc-fill-red);
    background: var(--mc-text-paper);
    color: var(--mc-fill-red);
    font-family: var(--mc-font-display);
    font-size: clamp(10px, calc(var(--poster) * 0.21), 26px);
    line-height: 1;
    letter-spacing: 0.3px;
    text-align: center;
    text-transform: uppercase;
    rotate: -9deg;
  }
  .poster[data-state="large"] .stamp {
    border-color: var(--mc-text-ink-on-hue);
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
  }
  .poster[data-state="missing"] .stamp {
    border: 2px dashed var(--mc-text-ink-on-hue);
    color: var(--mc-text-ink-on-hue);
  }
  .team {
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    width: calc(var(--poster) * 1.18);
    rotate: 0deg;
    z-index: 1;
  }
  .faces {
    display: grid;
    grid-template-columns: 1fr;
    aspect-ratio: 1;
    gap: 2px;
    background: var(--mc-line-void);
    border: 2px solid var(--mc-line-void);
  }
  .faces[data-count="2"] {
    grid-template-columns: 1fr 1fr;
  }
  .faces[data-count="3"],
  .faces[data-count="4"] {
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr 1fr;
  }
  .face {
    min-width: 0;
    min-height: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
  }
  .initial {
    display: grid;
    place-items: center;
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-display);
    font-size: 22px;
  }
  /* What is left of the sheet torn off a freed mutant: a corner still pasted up. */
  .scrap {
    position: absolute;
    pointer-events: none;
    left: -3px;
    top: -4px;
    width: 46%;
    height: 24%;
    background: color-mix(in srgb, var(--mc-line-paper) 72%, var(--mc-fill-ink));
    clip-path: polygon(0 0, 100% 0, 72% 34%, 80% 52%, 44% 58%, 40% 84%, 14% 74%, 0 100%);
  }
  /* The whole old sheet, in two halves; seen only while it is being torn away. */
  .sheet {
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0;
  }
  .half {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--mc-line-paper) 72%, var(--mc-fill-ink));
    clip-path: polygon(0 0, 46% 0, 58% 28%, 44% 52%, 56% 76%, 48% 100%, 0 100%);
  }
  .half + .half {
    clip-path: polygon(46% 0, 100% 0, 100% 100%, 48% 100%, 56% 76%, 44% 52%, 58% 28%);
  }
  .note {
    padding: 6px 10px 0;
    font-size: 13px;
    line-height: 1.35;
  }
  .note:last-child {
    padding-bottom: 8px;
  }

  /* A phone held sideways leaves under 200px above the Briefing's buttons: the whole wall still has to fit. */
  @container mc-screen (max-height: 500px) {
    section {
      --poster: clamp(44px, min(14.2cqw, 17cqh), 92px);
    }
    header {
      padding-block: 2px;
    }
    .frame h2 {
      font-size: 18px;
    }
    .wall {
      padding-block: 7px 5px;
    }
    .name {
      min-height: 1.1em;
    }
  }

  /* Sideways with room across: the notes go beside the wall, where they show without scrolling. */
  @container mc-screen (max-height: 500px) {
    @container (min-width: 600px) {
      section {
        --poster: clamp(44px, min(9.6cqw, 19cqh), 92px);
        display: grid;
        grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
      }
      header {
        grid-column: 1 / -1;
      }
      .note:first-child {
        padding-top: 8px;
      }
    }
  }

  @keyframes mc-wanted-tear-left {
    0%,
    25% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translate(-45%, -35%) rotate(-28deg);
    }
  }
  @keyframes mc-wanted-tear-right {
    0%,
    25% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translate(45%, -20%) rotate(24deg);
    }
  }
  @keyframes mc-wanted-show {
    from,
    to {
      opacity: 1;
    }
  }
  /* The posters that have news take turns, left to right. */
  :host([entering]) .poster[data-news="stamp"] .stamp {
    animation: mc-enter-stamp 320ms calc(350ms + var(--i, 0) * var(--step, 0ms)) ease-in both;
  }
  :host([entering]) .poster[data-news="torn"] .sheet {
    opacity: 1;
  }
  :host([entering]) .poster[data-news="torn"] .half {
    animation: mc-wanted-tear-left 700ms calc(350ms + var(--i, 0) * var(--step, 0ms)) ease-in both;
  }
  :host([entering]) .poster[data-news="torn"] .half + .half {
    animation-name: mc-wanted-tear-right;
  }
  :host([entering]) .poster[data-news="torn"] .stamp {
    animation: mc-enter-stamp 300ms calc(800ms + var(--i, 0) * var(--step, 0ms)) ease-in both;
  }
`;
