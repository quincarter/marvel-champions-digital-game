import { css, unsafeCSS } from "lit";
import { tornEdge } from "./torn-edge.js";

/** Drawn for a 1440 x 900 table; the hole and the words shrink with a smaller one, and stack where it is tall. */
export const McLostIssueStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
    overflow: hidden;
    container-type: size;
    color: var(--mc-text-paper);
    font-family: var(--mc-font-body);
  }
  @keyframes to-grey {
    from {
      -webkit-backdrop-filter: grayscale(0) contrast(1) brightness(1);
      backdrop-filter: grayscale(0) contrast(1) brightness(1);
    }
  }
  /* Three jerks: half open, a catch, then all the way. */
  @keyframes tear-open {
    from {
      clip-path: ${unsafeCSS(tornEdge(0.02))};
      transform: scale(1.02) rotate(-2deg);
    }
    35% {
      clip-path: ${unsafeCSS(tornEdge(0.5))};
      transform: rotate(1.4deg);
    }
    50% {
      clip-path: ${unsafeCSS(tornEdge(0.55))};
      transform: rotate(-1deg);
    }
  }
  @keyframes pop {
    0% {
      opacity: 0;
      transform: scale(0.4);
    }
    55% {
      opacity: 1;
      transform: scale(1.05);
    }
    78% {
      transform: scale(0.98);
    }
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(30px);
    }
  }
  .grey {
    position: absolute;
    inset: 0;
    -webkit-backdrop-filter: grayscale(1) contrast(1.1) brightness(0.3);
    backdrop-filter: grayscale(1) contrast(1.1) brightness(0.3);
    animation: to-grey 420ms linear;
  }
  .page {
    --hole: min(45.8cqw, 73cqh);
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: var(--hole) minmax(0, 36.2cqw);
    column-gap: 5.2cqw;
    align-content: center;
    justify-content: center;
    align-items: center;
    padding: 16px;
  }
  .hole {
    position: relative;
    height: var(--hole);
  }
  .torn {
    position: absolute;
    inset: 0;
    clip-path: ${unsafeCSS(tornEdge(1))};
  }
  .edge {
    inset: -10px;
    background: var(--mc-fill-card);
  }
  .villain {
    background: var(--mc-fill-void);
  }
  .villain mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .bubble {
    position: absolute;
    left: 50%;
    bottom: 5%;
    width: 61%;
    margin: 0;
    padding: 9px 15px 11px;
    background: var(--mc-fill-card);
    color: var(--mc-text-ink);
    border: 3px solid var(--mc-line-ink);
    border-radius: 18px;
    box-shadow: 4px 5px 0 color-mix(in srgb, var(--mc-fill-void) 66%, transparent);
    font-size: clamp(13px, 1.32cqw, 19px);
    font-weight: 700;
    line-height: 1.3;
    transform-origin: 20% 0;
  }
  .bubble b {
    display: block;
    color: var(--mc-text-red);
    font-size: 0.75em;
  }
  .ways {
    display: flex;
    flex-direction: column;
    gap: 12px;
    max-height: calc(100cqh - 32px);
    padding: 4px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  /* Its parts keep their height: a list too long for the room scrolls. */
  .ways > * {
    flex: none;
  }
  h1 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: clamp(30px, 4.6cqw, 66px);
    line-height: 1;
    text-transform: uppercase;
  }
  .says,
  .gone {
    margin: 2px 0 0;
    font-size: clamp(14px, 1.25cqw, 18px);
    font-weight: 600;
    line-height: 1.4;
  }
  .gone {
    padding: 0;
    list-style: none;
    color: var(--mc-text-caution);
  }
  .ways > .ctl {
    position: relative;
    margin-top: 14px;
    height: clamp(48px, 7.1cqh, 64px);
  }
  .ways > .ctl mc-button {
    display: block;
    width: 100%;
    height: 100%;
    --mc-primary-label-size: 25px;
    --line: var(--mc-line-paper);
  }
  .note {
    position: absolute;
    inset: auto 16px 16px;
    margin: 0 auto;
    width: fit-content;
    padding: 8px 14px;
    background: var(--mc-fill-ink);
    font-weight: 700;
    pointer-events: none;
  }
  .note:empty {
    display: none;
  }
  .row {
    display: flex;
    gap: 12px;
  }
  .row mc-button {
    flex: 1 1 0;
    min-width: 0;
    height: 46px;
    --mc-button-size: 15px;
    --line: color-mix(in srgb, var(--mc-line-paper) 60%, var(--mc-fill-ink));
  }
  .more mc-button {
    height: 44px;
    --mc-button-size: 13px;
    --line: color-mix(in srgb, var(--mc-line-paper) 35%, var(--mc-fill-ink));
  }
  @container (max-aspect-ratio: 1/1) {
    .page {
      --hole: 50.9cqh;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: var(--hole) minmax(0, auto);
      row-gap: 26px;
      align-content: start;
      padding: 18px 14px 12px;
    }
    .hole {
      height: auto;
      align-self: stretch;
    }
    .bubble {
      left: 12px;
      right: 48px;
      bottom: 4%;
      width: auto;
      font-size: 15px;
    }
    .bubble b {
      font-size: 14px;
    }
    .ways {
      gap: 8px;
      align-self: start;
      max-height: 100%;
      padding: 0;
    }
    h1 {
      font-size: 34px;
    }
    .ways > .ctl {
      margin-top: 2px;
      height: 48px;
    }
    .row {
      gap: 8px;
    }
  }
  @container (max-aspect-ratio: 1/1) and (min-width: 600px) {
    h1 {
      font-size: 52px;
    }
    .says,
    .gone {
      font-size: 17px;
    }
    .bubble {
      left: 40%;
      right: 24px;
      font-size: 18px;
    }
  }
  /* A short phone, either way up. */
  @container (max-aspect-ratio: 1/1) and (max-height: 700px) {
    .page {
      --hole: 45cqh;
    }
    .next {
      display: none;
    }
  }
  @container (max-height: 480px) and (min-aspect-ratio: 1/1) {
    .page {
      --hole: min(44cqw, 80cqh);
      grid-template-columns: var(--hole) minmax(0, 46cqw);
      padding: 8px 16px;
    }
    .ways {
      gap: 7px;
      max-height: calc(100cqh - 16px);
    }
    .next {
      display: none;
    }
    .ways > .ctl {
      margin-top: 0;
      height: 46px;
    }
    .bubble {
      left: 24%;
      width: 80%;
      box-sizing: border-box;
      padding: 6px 11px 7px;
    }
  }
  :host([entering]) .torn {
    animation: tear-open 760ms var(--tear-at) ease-out backwards;
  }
  :host([entering]) .bubble {
    animation: pop 420ms calc(var(--tear-at) + 670ms) ease-out backwards;
  }
  :host([entering]) .ways {
    pointer-events: none;
    animation: rise 300ms calc(var(--tear-at) + 870ms) ease-out backwards;
  }
  :host([still]) .grey {
    animation: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .grey {
      animation: none;
    }
  }
  /*
   * To the dark, as the table's own camera goes. Never by fading the element itself: a see-through element filters
   * nothing behind it, so the table would flash back into color.
   */
  :host([leaving]) .page {
    opacity: 0;
    transition: opacity 200ms ease;
  }
`;
