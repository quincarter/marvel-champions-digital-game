import { css } from "lit";

/**
 * The map: deep space, each place's light once the crew has been there, the route, the portholes and the crew. Space stays
 * dark in both colour schemes, so its inks are the fixed ones. Only transform, opacity, the route's dash and the crew's
 * offset move.
 */
export const McRunMapStyles = css`
  :host {
    --space: #07060f;
    --starlight: #f4efe3;
    --gold: #ffd36a;
    --flame: #ff8a2b;
    --ink: #14110e;
    display: block;
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    overflow: hidden;
    background: var(--space);
    color: var(--starlight);
  }
  .scroll {
    position: absolute;
    inset: 0;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: rgb(244 239 227 / 35%) transparent;
  }
  .stage {
    position: relative;
    overflow: hidden;
    background:
      radial-gradient(120% 90% at 20% 0%, #1c1440 0%, transparent 60%),
      radial-gradient(110% 100% at 90% 100%, #06283a 0%, transparent 62%), var(--space);
  }
  .glow {
    position: absolute;
    left: var(--x);
    top: var(--y);
    width: calc(var(--r) * 6.4);
    height: calc(var(--r) * 6.4);
    margin: calc(var(--r) * -3.2) 0 0 calc(var(--r) * -3.2);
    border-radius: 50%;
    background: radial-gradient(closest-side, var(--glow), transparent);
    opacity: 0.07;
    pointer-events: none;
    mix-blend-mode: screen;
  }
  .glow.lit {
    opacity: 0.5;
  }
  .glow.market.lit {
    opacity: 0.3;
  }
  svg.sky {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .stars {
    fill: var(--starlight);
  }
  .stars.b {
    --twinkle-from: -2.4s;
  }
  .stars.c {
    --twinkle-from: -4.1s;
  }
  .ring {
    fill: none;
    stroke: var(--starlight);
    stroke-width: 1;
    opacity: 0.1;
  }
  .route {
    fill: none;
    stroke-linecap: round;
  }
  .ahead {
    stroke: var(--starlight);
    stroke-width: 3;
    stroke-dasharray: 1 12;
    opacity: 0.5;
  }
  .trail {
    stroke: var(--flame);
    stroke-width: 11;
    opacity: 0.28;
  }
  .flown {
    stroke: var(--gold);
    stroke-width: 4;
  }

  .place {
    all: unset;
    position: absolute;
    left: var(--x);
    top: calc(var(--y) - var(--r));
    width: max-content;
    max-width: var(--tag);
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .port {
    position: relative;
    flex: none;
    width: calc(var(--r) * 2);
    height: calc(var(--r) * 2);
    border-radius: 50%;
    transition: transform var(--mc-motion-slow) ease-out;
  }
  .lens {
    position: absolute;
    inset: 0;
    box-sizing: border-box;
    border: 4px solid var(--glow);
    border-radius: 50%;
    overflow: hidden;
    background: var(--ink);
    box-shadow:
      0 0 0 3px var(--space),
      0 0 26px -4px var(--glow);
  }
  .market .lens {
    border-width: 3px;
    border-radius: 24%;
  }
  .lens mc-page-crop,
  .lens img {
    display: block;
    width: 100%;
    height: 100%;
  }
  .lens img {
    object-fit: cover;
    image-rendering: pixelated;
  }
  .sealed .lens,
  .later .lens,
  .shut .lens,
  .unknown .lens {
    border-color: rgb(244 239 227 / 45%);
    border-style: dashed;
    box-shadow: 0 0 0 3px var(--space);
  }
  .sealed .lens > * {
    filter: grayscale(0.7) brightness(0.55);
  }
  .later .lens > *,
  .shut .lens > *,
  .unknown .lens > * {
    filter: grayscale(1) brightness(0.5);
  }
  .lost .lens > * {
    filter: grayscale(1) contrast(1.1);
  }
  .place:hover .port,
  .place:focus-visible .port {
    transform: scale(1.06);
  }
  .place[aria-pressed="true"] .lens {
    outline: 3px solid var(--starlight);
    outline-offset: 5px;
  }
  .place:focus-visible .lens {
    outline: 4px solid var(--gold);
    outline-offset: 5px;
  }
  /* The circle a chart draws round where you are. */
  .orbit {
    position: absolute;
    inset: calc(var(--r) * -0.2);
    border: 2px dashed var(--glow);
    border-radius: 50%;
  }
  .mark {
    position: absolute;
    /* On the rim, down and to the right, whatever the circle's size. */
    left: 85.4%;
    top: 85.4%;
    transform: translate(-50%, -50%);
    width: 26px;
    height: 26px;
    box-sizing: border-box;
    display: grid;
    place-items: center;
    border: 2px solid var(--space);
    border-radius: 50%;
    background: var(--starlight);
    color: #14110f;
  }
  .mark svg {
    width: 14px;
    height: 14px;
    fill: none;
    stroke: currentColor;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .won .mark,
  .passed .mark {
    background: #1f7a4c;
    color: #ffffff;
  }
  .next .mark {
    background: #c8102e;
    color: #ffffff;
  }
  .open .mark {
    background: #b6e13d;
  }
  .market .orbit {
    inset: calc(var(--r) * -0.42);
  }
  .market .mark {
    left: 90%;
    top: 90%;
  }
  .tag {
    position: relative;
    box-sizing: border-box;
    max-width: 100%;
    margin-top: 6px;
    padding: 4px 9px 5px;
    background: rgb(7 6 15 / 86%);
    border-left: 3px solid var(--glow);
    text-align: left;
  }
  .sealed .tag,
  .later .tag,
  .shut .tag,
  .unknown .tag {
    border-left-color: rgb(244 239 227 / 45%);
  }
  .name,
  .line {
    display: block;
  }
  .name {
    font-family: var(--mc-font-display);
    font-size: var(--name);
    line-height: 1.02;
    letter-spacing: 0.4px;
    text-wrap: balance;
  }
  .line {
    margin-top: 1px;
    font-family: var(--mc-font-body);
    font-size: 12px;
    font-weight: 700;
    line-height: 1.2;
  }
  .sealed .name,
  .later .name {
    opacity: 0.8;
  }
  /* A phone on its side: the places are small and the plate says the rest. */
  :host([short]) .line {
    display: none;
  }
  :host([short]) .tag {
    margin-top: 2px;
    padding: 2px 6px;
  }
  :host([short]) .mark {
    width: 20px;
    height: 20px;
  }

  .crew {
    position: absolute;
    left: 0;
    top: 0;
    display: flex;
    pointer-events: none;
    offset-rotate: 0deg;
    offset-distance: 100%;
    offset-anchor: center;
  }
  .crew.beside {
    offset-anchor: left center;
  }
  .ship {
    display: flex;
    align-items: center;
    filter: drop-shadow(0 3px 0 rgb(7 6 15 / 80%));
  }
  .face {
    width: var(--face);
    height: var(--face);
    box-sizing: border-box;
    border: 3px solid var(--gold);
    border-radius: 50%;
    overflow: hidden;
    background: var(--ink);
    display: grid;
    place-items: center;
    font-family: var(--mc-font-display);
    font-size: 16px;
  }
  .face + .face {
    margin-left: calc(var(--face) * -0.28);
  }
  .face mc-picture-tile {
    display: block;
    width: 100%;
    height: 100%;
  }
  .flame {
    width: calc(var(--face) * 0.8);
    height: calc(var(--face) * 0.42);
    margin-right: calc(var(--face) * -0.22);
    background: linear-gradient(90deg, transparent, var(--flame) 45%, #fff3b0);
    clip-path: polygon(100% 0, 100% 100%, 0 50%);
    transform-origin: right center;
  }

  @keyframes map-twinkle {
    50% {
      opacity: 0.35;
    }
  }
  @keyframes map-orbit {
    to {
      transform: rotate(1turn);
    }
  }
  @keyframes map-hover {
    50% {
      transform: translateY(-4px);
    }
  }
  @keyframes map-flame {
    50% {
      transform: scaleX(0.6);
    }
  }
  @keyframes map-sign {
    0%,
    44%,
    50%,
    100% {
      opacity: 1;
    }
    47% {
      opacity: 0.45;
    }
  }
  @keyframes map-fade {
    from {
      opacity: 0;
    }
  }
  @keyframes map-pop {
    from {
      opacity: 0;
      transform: scale(0.3);
    }
    65% {
      opacity: 1;
      transform: scale(1.09);
    }
  }
  @keyframes map-draw {
    from {
      stroke-dashoffset: 1;
    }
    to {
      stroke-dashoffset: 0;
    }
  }
  @keyframes map-fly {
    from {
      offset-distance: 0%;
    }
  }
  :host(:not([still])) .stars {
    animation: map-twinkle 6s ease-in-out var(--twinkle-from, 0s) infinite;
  }
  :host(:not([still])) .orbit {
    animation: map-orbit 30s linear infinite;
  }
  :host(:not([still])) .ship {
    animation: map-hover 3.2s ease-in-out infinite;
  }
  :host(:not([still])) .flame {
    animation: map-flame 260ms ease-in-out infinite;
  }
  :host(:not([still])) .open .lens {
    animation: map-sign 5s linear infinite;
  }
  :host([entering]) .glow {
    animation: map-fade 700ms ease-out both;
    animation-delay: var(--at);
  }
  :host([entering]) .port {
    animation: map-pop 420ms ease-out both;
    animation-delay: var(--at);
  }
  :host([entering]) .tag {
    animation: map-fade 300ms ease-out both;
    animation-delay: calc(var(--at) + 180ms);
  }
  :host([entering]) :is(.flown, .trail) {
    stroke-dasharray: 1;
    animation: map-draw 1000ms ease-in-out 200ms both;
  }
  :host([entering]) .ahead {
    animation: map-fade 500ms ease-out 1200ms both;
  }
  :host([entering]) .crew {
    animation: map-fly 850ms cubic-bezier(0.4, 0, 0.2, 1) 1100ms both;
  }
  @media (prefers-reduced-motion: reduce) {
    :host .stars,
    :host .orbit,
    :host .ship,
    :host .flame,
    :host .open .lens {
      animation: none !important;
    }
    .port {
      transition: none;
    }
  }
  :host([still]) .port {
    transition: none;
  }
`;
