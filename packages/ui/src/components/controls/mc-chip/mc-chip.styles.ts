import { css } from "lit";
import { PressBaseStyles } from "../../../shared/press/press.styles.js";

export const McChipStyles = [
  PressBaseStyles,
  css`
    :host {
      min-width: 0;
      min-height: var(--chip-height, 44px);
    }
    .box {
      height: 100%;
      min-height: inherit;
      display: grid;
      place-items: center;
      /* An inside glyph slides the word over: half the shift each side. */
      padding: 0 var(--chip-pad, 4px) 0 calc(var(--chip-pad, 4px) + 2 * var(--mc-label-shift, 0px));
      background: var(--chip-fill, var(--mc-fill-card));
      color: var(--chip-color, inherit);
      border: 2px var(--chip-border, solid) var(--chip-line, var(--mc-line-ink));
      font-family: var(--chip-font, var(--mc-font-display));
      font-weight: var(--chip-weight, 400);
      letter-spacing: var(--chip-tracking, 2px);
      text-transform: var(--chip-case, uppercase);
      font-size: var(--chip-size, 20px);
      line-height: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .box.pictured {
      display: flex;
      align-items: center;
      gap: 8px;
      padding-left: 0;
      padding-right: 12px;
    }
    .pictured mc-picture-tile {
      flex: none;
      width: var(--chip-height, 44px);
      align-self: stretch;
    }
    .pictured span {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    :host([selected]) .box {
      background: var(--chip-on-fill, var(--mc-fill-ink));
      color: var(--chip-on-color, var(--mc-text-paper));
    }
    :host([disabled]) .box {
      opacity: var(--mc-disabled-alpha, 0.5);
      border-color: color-mix(in srgb, var(--mc-line-ink) 40%, transparent);
    }
    :host([link]) {
      min-height: 0;
    }
    :host([link]) .box {
      border: 0;
      background: none;
      font-family: var(--mc-font-body);
      font-size: var(--mc-small-10, 10px);
      font-weight: 700;
      letter-spacing: 0.14em;
      padding: 2px 0;
      place-items: start;
    }
  `,
];
