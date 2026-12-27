import { BaseStyles } from "@mc/ui";
import { css } from "lit";

export const McMatShelfStyles = [
  BaseStyles,
  css`
    :host {
      display: block;
    }
    h4 {
      margin: 0 4px 4px;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 19px;
      line-height: 1.1;
    }
    .tiles {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(140px, 45%), 1fr));
      gap: 12px;
      /* Room for the chosen tile's ring inside a scrolling parent's clip. */
      padding: 4px;
    }
    mc-press-card {
      --press-card-pad: 0;
      --press-card-inner-height: 100%;
      --press-card-border: 3px solid var(--mc-line-ink);
      --press-card-on-border: 3px solid var(--mc-line-ink);
      min-width: 0;
    }
    ::slotted([slot="editor"]) {
      grid-column: 1 / -1;
      grid-row: 2;
    }
    mc-press-card[data-open] {
      outline: 4px dashed var(--mc-line-red);
      outline-offset: 2px;
    }
    mc-press-card[selected] {
      box-shadow: 0 0 0 4px var(--mc-fill-red);
    }
    .picture {
      position: relative;
      display: block;
      aspect-ratio: 7 / 5;
      overflow: hidden;
    }
    img {
      display: block;
      -webkit-user-drag: none;
    }
    img.full {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    img.scan {
      max-width: none;
    }
    .swatch {
      display: block;
      height: 100%;
      background-color: var(--mc-fill-spent);
      background-image: radial-gradient(
        color-mix(in srgb, var(--mc-text-paper) 30%, transparent) 1.5px,
        transparent 2px
      );
      background-size: 11px 11px;
    }
    .swatch.tinted {
      background-color: hsl(var(--mat-hue) 70% 38%);
    }
    .picture[data-kind="add"] {
      display: grid;
      place-items: center;
      border-bottom: 3px dashed var(--mc-line-ink);
    }
    .plus {
      width: 44px;
      height: 44px;
      fill: none;
      stroke: currentColor;
      stroke-width: 4;
    }
    [data-locked] img,
    [data-locked] .swatch {
      filter: grayscale(1) brightness(0.5);
    }
    .lock {
      position: absolute;
      left: 50%;
      top: 50%;
      height: 40px;
      transform: translate(-50%, -50%);
      fill: none;
    }
    .shackle {
      stroke: var(--mc-text-paper);
      stroke-width: 3;
    }
    .case {
      fill: var(--mc-text-paper);
    }
    .keyway {
      stroke: var(--mc-line-void);
      stroke-width: 3;
    }
    .name,
    .about {
      display: block;
      padding: 0 8px;
      overflow-wrap: anywhere;
    }
    .name {
      margin-top: 6px;
      font-family: var(--mc-font-display);
      font-size: 19px;
      line-height: 1.1;
    }
    .about {
      padding-bottom: 8px;
      margin-top: 2px;
      font-family: var(--mc-font-body);
      font-size: 13px;
      font-weight: 600;
      line-height: 1.3;
    }
    .hidden-word {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `,
];
