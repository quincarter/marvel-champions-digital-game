import { css } from "lit";

/**
 * Google: its branding guidelines' light and dark buttons (tokens, so dark mode follows the theme). Discord: blurple with
 * a white mark. Email: the secondary `mc-button` look (paper, ink outline, inverts on hover).
 */
export const McAccountProviderButtonStyles = css`
  :host {
    display: block;
    width: 100%;
    min-block-size: 48px;
    --fill: var(--mc-fill-paper);
    --ink: var(--mc-text-ink);
    --line: var(--mc-line-ink);
    --stroke: 2.5px;
    --font: var(--mc-font-body);
    --weight: 800;
    --case: uppercase;
    --track: 1.2px;
    --size: 16px;
  }
  :host([provider="google"]) {
    --fill: var(--mc-brand-google-fill);
    --ink: var(--mc-brand-google-ink);
    --line: var(--mc-brand-google-line);
    --stroke: 1px;
    --font: Roboto, var(--mc-font-body), sans-serif;
    --weight: 500;
    --case: none;
    --track: 0.25px;
  }
  :host([provider="discord"]) {
    --fill: var(--mc-brand-discord-fill);
    --ink: #ffffff;
    --line: var(--mc-brand-discord-fill);
    --stroke: 1px;
    --weight: 700;
    --case: none;
    --track: 0.2px;
  }
  button {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    width: 100%;
    min-block-size: inherit;
    padding: 6px 16px;
    background: var(--fill);
    outline: var(--stroke) solid var(--line);
    outline-offset: calc(var(--stroke) / -2);
    cursor: pointer;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  .mark {
    flex: 0 0 auto;
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    color: var(--ink);
  }
  svg {
    width: 100%;
    height: 100%;
    display: block;
  }
  .label {
    min-width: 0;
    color: var(--ink);
    font-family: var(--font);
    font-weight: var(--weight);
    font-size: var(--size);
    letter-spacing: var(--track);
    text-transform: var(--case);
    /* A longer translation wraps onto a second line rather than being cut. */
    line-height: 1.2;
    text-align: center;
    overflow-wrap: anywhere;
  }
  :host([disabled]) button {
    cursor: default;
    opacity: var(--mc-disabled-alpha, 0.5);
  }
  @media (hover: hover) {
    :host([provider="email"]:hover:not([disabled])) {
      --fill: var(--mc-fill-ink);
      --ink: var(--mc-text-paper);
    }
    :host([provider="google"]:hover:not([disabled])) button {
      background: color-mix(in srgb, var(--mc-brand-google-ink) 8%, var(--mc-brand-google-fill));
    }
    :host([provider="discord"]:hover:not([disabled])) {
      --fill: #4752c4;
      --line: #4752c4;
    }
  }
`;
