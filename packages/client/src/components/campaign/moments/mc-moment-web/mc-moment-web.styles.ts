import { css } from "lit";

/**
 * The web over the city, on a night sky in the campaign's blue. Everything is placed in percent of the picture, so it
 * fits any width with no sideways scroll; only transform and opacity move.
 */
export const McMomentWebStyles = css`
  :host {
    display: block;
    min-width: 0;
    font-family: var(--mc-font-body);
    color: var(--mc-text-paper);
  }
  section {
    border: 3px solid var(--mc-line-paper);
    background: color-mix(in srgb, var(--mc-fill-cost) 22%, var(--mc-fill-ink));
    box-shadow: 5px 5px 0 var(--mc-line-void);
    margin: 0 5px 5px 0;
    overflow: hidden;
  }
  h2 {
    margin: 0;
    padding: 8px 12px 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 26px;
    letter-spacing: 1px;
    color: var(--mc-text-caution);
  }
  p {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .summary {
    padding: 0 12px 6px;
    font-weight: 800;
    font-size: 15px;
    line-height: 1.3;
  }
  .stage {
    position: relative;
    height: 176px;
    overflow: hidden;
    border-block: 2px solid var(--mc-line-void);
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  path,
  polyline {
    fill: none;
    vector-effect: non-scaling-stroke;
  }
  .web {
    stroke: color-mix(in srgb, var(--mc-line-paper) 32%, transparent);
    stroke-width: 1px;
  }
  .city {
    fill: var(--mc-fill-void);
  }
  .window {
    fill: color-mix(in srgb, var(--mc-fill-caution) 70%, transparent);
  }
  .strand {
    stroke: color-mix(in srgb, var(--mc-line-paper) 70%, transparent);
    stroke-width: 2px;
  }
  .travelled {
    stroke: var(--mc-fill-caution);
    stroke-width: 4px;
    stroke-linecap: round;
  }
  .travelled[data-way="down"] {
    stroke: var(--mc-fill-red);
  }
  .node {
    position: absolute;
    width: 5px;
    height: 5px;
    margin: -2.5px 0 0 -2.5px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--mc-fill-paper) 45%, var(--mc-fill-ink));
  }
  .node[data-marked] {
    background: var(--mc-text-paper);
  }
  .pin {
    position: absolute;
    left: -4px;
    top: -4px;
    width: 9px;
    height: 9px;
    border: 2px solid var(--mc-line-paper);
    background: var(--mc-fill-ink);
    transform: rotate(45deg);
  }
  .node[data-marked] .pin {
    background: var(--mc-text-paper);
  }
  .node[data-crossed] .pin {
    border-color: var(--mc-line-void);
    background: var(--mc-fill-caution);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--mc-fill-caution) 45%, transparent);
  }
  .number {
    position: absolute;
    left: 50%;
    bottom: 12px;
    transform: translateX(-50%);
    font-family: var(--mc-font-display);
    font-size: 17px;
    line-height: 1;
    text-shadow: 1px 1px 0 var(--mc-line-void);
  }
  .node[data-crossed] .number {
    font-size: 23px;
    color: var(--mc-text-caution);
  }
  .was {
    position: absolute;
    width: 14px;
    height: 14px;
    margin: -9px 0 0 -9px;
    border: 2px dashed var(--mc-line-paper);
    border-radius: 50%;
  }
  /* The size of the picture, so a percent of a translate is a percent of the picture. */
  .swinger {
    position: absolute;
    inset: 0;
    pointer-events: none;
    transform: translate(var(--to-x), var(--to-y));
  }
  .thread {
    position: absolute;
    left: -1px;
    top: -100%;
    width: 2px;
    height: 100%;
    background: var(--mc-line-paper);
  }
  .hero {
    position: absolute;
    top: 7px;
    left: -23px;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    width: 46px;
    height: 46px;
    overflow: hidden;
    border: 3px solid var(--mc-line-paper);
    border-radius: 50%;
    background: var(--mc-fill-red);
    box-shadow: 0 0 0 2px var(--mc-line-void);
  }
  .hero mc-picture-tile {
    width: 100%;
    height: 100%;
  }
  .initial {
    font-family: var(--mc-font-display);
    font-size: 24px;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    padding: 8px 12px 10px;
    border-bottom: 1px solid color-mix(in srgb, var(--mc-line-paper) 25%, transparent);
  }
  h3 {
    margin: 0 0 4px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 19px;
    letter-spacing: 0.5px;
    color: var(--mc-text-caution);
  }
  li p {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 8px;
    align-items: start;
    font-size: 13px;
    line-height: 1.4;
  }
  li p + p {
    margin-top: 6px;
  }
  .note {
    padding: 8px 12px 0;
    font-size: 14px;
    font-weight: 800;
  }
  .why {
    padding: 6px 12px 10px;
    font-size: 12px;
    line-height: 1.4;
    opacity: 0.8;
  }

  /* The swing from the old reputation to the new, then each crossed node lights and says what it brings. */
  @keyframes mc-web-swing {
    0% {
      transform: translate(var(--from-x), var(--from-y));
    }
    50% {
      transform: translate(var(--mid-x), var(--mid-y));
    }
    100% {
      transform: translate(var(--to-x), var(--to-y));
    }
  }
  @keyframes mc-web-lean {
    35% {
      transform: rotate(var(--lean));
    }
    75% {
      transform: rotate(calc(var(--lean) / -3));
    }
  }
  @keyframes mc-web-fade {
    from {
      opacity: 0;
    }
  }
  @keyframes mc-web-light {
    from {
      opacity: 0.3;
    }
  }
  :host([entering]) .swinger {
    animation: mc-web-swing 1100ms 400ms ease-in-out both;
  }
  :host([entering]) .hero {
    transform-origin: 50% -30px;
    animation: mc-web-lean 1300ms 400ms ease-in-out;
  }
  :host([entering]) .travelled {
    animation: mc-web-fade 500ms 1100ms ease-out both;
  }
  :host([entering]) .node[data-crossed] .pin,
  :host([entering]) .node[data-crossed] .number {
    animation: mc-web-light 260ms calc(1400ms + var(--i, 0) * 180ms) ease-out both;
  }
  :host([entering]) {
    --mc-enter-row: mc-enter 220ms ease-out both;
    --mc-enter-row-delay: 1500ms;
    --mc-enter-step-ms: 180ms;
  }
`;
