import { css } from "lit";

/**
 * Fills its host on paper. Tall: heading, sample game, choices, button, the sample game taking what is left. Wide: the
 * sample game at the left and everything said about it at the right. A screen too short for both scrolls its choices
 * (and, shorter still, the whole page); the button stays at the foot.
 */
export const McTableChoiceStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
    container-type: size;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    font-family: var(--mc-font-body);
  }
  .page {
    height: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(140px, 1fr) auto auto;
    grid-template-areas: "head" "demo" "choices" "foot";
    gap: 10px;
    padding: 40px 14px 14px;
    overflow-y: auto;
  }
  header {
    grid-area: head;
    text-align: center;
  }
  h1 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 32px;
    line-height: 1;
    letter-spacing: 1px;
    text-transform: uppercase;
  }
  p {
    margin: 6px 0 0;
    font-size: 14px;
    line-height: 1.35;
  }
  .demo {
    grid-area: demo;
    position: relative;
    min-height: 0;
  }
  .shot {
    position: absolute;
    inset: 0;
    visibility: hidden;
    opacity: 0;
  }
  .shot[data-on] {
    visibility: visible;
    opacity: 1;
  }
  @media (prefers-reduced-motion: no-preference) {
    :host(:not([reduced-motion])) .shot {
      transition:
        opacity 180ms ease,
        visibility 180ms;
    }
  }
  img,
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: drop-shadow(0 3px 10px color-mix(in srgb, var(--mc-fill-void) 45%, transparent));
    user-select: none;
  }
  .ink {
    fill: var(--mc-fill-ink);
  }
  .paper {
    fill: var(--mc-text-paper);
  }
  .parchment {
    fill: var(--mc-text-parchment);
  }
  .caution {
    fill: var(--mc-fill-caution);
  }
  .red {
    fill: var(--mc-fill-red);
  }
  .choices {
    grid-area: choices;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
    padding: 4px;
  }
  .choice {
    flex: none;
    display: block;
    width: 100%;
    padding: 7px 12px;
    text-align: left;
    font: inherit;
    color: inherit;
    cursor: pointer;
    background: var(--mc-fill-paper);
    border: 3px solid var(--mc-line-ink);
    border-radius: var(--mc-radius, 0);
  }
  /* Picked: ink, a red ring and a tick. Only being looked at: parchment inside a dashed line. */
  .choice[aria-checked="true"] {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    box-shadow: 0 0 0 4px var(--mc-fill-red);
  }
  .choice[aria-checked="true"] .name::after {
    content: "\\2713";
    content: "\\2713" / "";
    float: right;
  }
  .choice[data-shown][aria-checked="false"] {
    background: var(--mc-fill-parchment);
    border-style: dashed;
  }
  .choice:focus-visible {
    outline: 3px solid var(--mc-fill-cost);
    outline-offset: 5px;
  }
  .name {
    display: block;
    font-family: var(--mc-font-display);
    font-size: 21px;
    line-height: 1.1;
    letter-spacing: 1px;
  }
  .about {
    display: block;
    font-size: 13px;
    font-weight: 600;
    line-height: 1.3;
  }
  footer {
    grid-area: foot;
    text-align: center;
  }
  footer p {
    margin: 0 0 8px;
    font-size: 13px;
  }
  .buttons {
    display: flex;
    gap: 10px;
    justify-content: center;
  }
  .buttons > .ctl {
    position: relative;
    flex: 0 1 340px;
  }
  .buttons > .ctl:has(.back) {
    flex: 0 1 140px;
  }
  mc-button {
    display: block;
    width: 100%;
    height: 50px;
    --mc-primary-label-size: 23px;
  }
  @container (min-width: 560px) and (min-aspect-ratio: 1/1) {
    .page {
      grid-template-columns: minmax(0, 1fr) clamp(260px, 30cqw, 420px);
      grid-template-rows: auto minmax(0, 1fr) auto;
      grid-template-areas: "demo head" "demo choices" "demo foot";
      column-gap: 20px;
      padding: 44px 22px 22px;
    }
    header {
      text-align: left;
    }
    h1 {
      font-size: 40px;
    }
    p {
      font-size: 15px;
    }
    .choices {
      overflow-y: auto;
    }
  }
  /* A short phone held upright: the names stay, and only the layout shown says its sentence, so the game is bigger. */
  @container (max-width: 599px) and (max-height: 760px) {
    .page {
      padding-top: 16px;
    }
    .choice:not([data-shown]) .about {
      display: none;
    }
  }
  /* A phone on its side: the same, so all three names are on screen without a scroll. */
  @container (max-height: 480px) {
    .page {
      padding: 14px 14px 10px;
      gap: 4px 16px;
    }
    .choices {
      gap: 6px;
    }
    .choice {
      padding: 4px 10px;
    }
    .choice:not([data-shown]) .about {
      display: none;
    }
    .name {
      font-size: 18px;
    }
    h1 {
      font-size: 24px;
    }
    header p,
    footer p {
      font-size: 12px;
      margin-top: 3px;
    }
    footer p {
      margin: 0 0 6px;
    }
    mc-button {
      height: 44px;
    }
  }
`;
