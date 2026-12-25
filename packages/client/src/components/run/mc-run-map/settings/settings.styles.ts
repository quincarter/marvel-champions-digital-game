import { css } from "lit";

/** Hydra's America: winter blue to red, its own flags, snow over the mountains and a Quinjet's trail. */
const HydraAmericaStyles = css`
  :host([setting="hydra-america"]) {
    --space: #0b0d16;
    --gold: #f3f7ff;
    --flame: #6fc3ff;
  }
  :host([setting="hydra-america"]) .stage {
    background: linear-gradient(105deg, #18406b 0%, #3a4a78 30%, #6b2f4a 56%, #7d1622 78%, #3c0710 100%);
  }
  :host([setting="hydra-america"]) .stage.tall {
    background: linear-gradient(180deg, #18406b 0%, #3a4a78 34%, #6b2f4a 56%, #7d1622 78%, #3c0710 100%);
  }
  :host([setting="hydra-america"]) .far {
    fill: #1f2744;
  }
  :host([setting="hydra-america"]) .near {
    fill: #0f1428;
  }
  .snow {
    fill: #dfeeff;
  }
  .snow.dim {
    opacity: 0.45;
  }
  .flakes {
    fill: #ffffff;
    opacity: 0.75;
  }
  .beam {
    fill: #ffe9b0;
    opacity: 0.16;
  }
  .beam.left {
    transform: rotate(-24deg);
  }
  .beam.right {
    transform: rotate(20deg);
  }
  .banner {
    fill: #1f7a3c;
    stroke: #0b0d16;
    stroke-width: 1.5;
  }
  .crest {
    fill: #ffd23c;
  }
  .sea {
    fill: #0c1a33;
  }
  .wave {
    fill: none;
    stroke: #6f8fc4;
    stroke-width: 2;
    stroke-dasharray: 26 40 10 54;
    opacity: 0.5;
  }
  .dusk {
    fill: #6a1220;
  }
  .wings {
    fill: #7a1524;
  }
  .house {
    fill: #a81c30;
  }
  .stone {
    fill: none;
    stroke: #ff5a6c;
    stroke-width: 3;
    opacity: 0.32;
  }
  .stone.s1 {
    --pulse-from: 0.4s;
  }
  .stone.s2 {
    --pulse-from: 0.8s;
  }
  .stone.s3 {
    --pulse-from: 1.2s;
  }
  .columns {
    stroke: #ffb3ba;
    stroke-width: 3;
    opacity: 0.7;
  }
  :host([setting="hydra-america"]) .flame {
    background: linear-gradient(90deg, transparent, var(--flame) 60%, #ffffff);
  }
  :host([setting="hydra-america"]:not([still])) .flakes {
    animation: map-snow 14s linear infinite;
  }
  :host([setting="hydra-america"]:not([still])) .flakes.slow {
    animation-duration: 23s;
  }
  :host([setting="hydra-america"]:not([still])) .beam.left {
    animation: map-sweep-left 9s ease-in-out infinite alternate;
  }
  :host([setting="hydra-america"]:not([still])) .beam.right {
    animation: map-sweep-right 11s ease-in-out infinite alternate;
  }
  :host([setting="hydra-america"]:not([still])) .wave {
    animation: map-wave 7s linear infinite;
  }
  :host([setting="hydra-america"]:not([still])) .stone {
    animation: map-pulse 3.4s ease-in-out var(--pulse-from, 0s) infinite;
  }
  @keyframes map-snow {
    to {
      transform: translate(-26px, var(--fall));
    }
  }
  @keyframes map-sweep-left {
    to {
      transform: rotate(14deg);
    }
  }
  @keyframes map-sweep-right {
    to {
      transform: rotate(-16deg);
    }
  }
  @keyframes map-wave {
    to {
      stroke-dashoffset: -130;
    }
  }
  @keyframes map-pulse {
    50% {
      opacity: 0.85;
    }
  }
`;

/** New York at night: a violet and orange sky, lit windows, and web for a route. */
const NewYorkStyles = css`
  :host([setting="new-york"]) {
    --space: #100a24;
    --gold: #ffffff;
    --flame: #7fe3ff;
  }
  :host([setting="new-york"]) .stage {
    background: linear-gradient(180deg, #17104a 0%, #4a1d7c 38%, #c2356d 72%, #ff8a4c 100%);
  }
  :host([setting="new-york"]) .stage.tall {
    background: linear-gradient(180deg, #17104a 0%, #4a1d7c 40%, #8f2a75 100%);
  }
  .moon {
    fill: #fff1c9;
  }
  .moonlight {
    fill: #fff1c9;
    opacity: 0.16;
  }
  .dots {
    fill: #ff5f8f;
    opacity: 0.4;
  }
  pattern circle {
    fill: #ff5f8f;
  }
  :host([setting="new-york"]) .far {
    fill: #43267a;
  }
  .middle {
    fill: #2a1a5c;
  }
  :host([setting="new-york"]) .near {
    fill: #150d33;
  }
  :host([setting="new-york"]) .trail {
    stroke-width: 7;
  }
  :host([setting="new-york"]) .flown {
    stroke-width: 3;
  }
  /* The line they swing on, up out of sight, in place of an engine. */
  :host([setting="new-york"]) .flame {
    position: absolute;
    left: 50%;
    bottom: 60%;
    z-index: -1;
    width: 3px;
    height: calc(var(--face) * 2.4);
    margin: 0;
    background: linear-gradient(0deg, #ffffff 40%, transparent);
    clip-path: none;
  }
  :host([setting="new-york"]) .ship {
    position: relative;
    transform-origin: 50% calc(var(--face) * -2.2);
  }
  :host([setting="new-york"]:not([still])) .ship {
    animation: map-swing 3s ease-in-out infinite alternate;
  }
  :host([setting="new-york"]:not([still])) .flame {
    animation: none;
  }
  @keyframes map-swing {
    from {
      transform: rotate(-5deg);
    }
    to {
      transform: rotate(5deg);
    }
  }
`;

/** Shared by the settings on the ground. */
const GroundStyles = css`
  .panes {
    fill: #ffd98a;
    opacity: 0.85;
  }
  .panes.dim {
    opacity: 0.4;
  }
  :host(:not([still])) .flicker {
    animation: map-flicker 5s steps(1) infinite;
  }
  :host(:not([still])) .flicker.late {
    animation-duration: 7s;
  }
  @keyframes map-flicker {
    0%,
    100% {
      opacity: 0.85;
    }
    40% {
      opacity: 0.1;
    }
    70% {
      opacity: 0.6;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :host :is(.flicker, .flakes, .beam, .wave, .stone) {
      animation: none !important;
    }
  }
`;

export const MapSettingStyles = [GroundStyles, HydraAmericaStyles, NewYorkStyles];
