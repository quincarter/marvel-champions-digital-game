import { css } from "lit";
import { PressBaseStyles } from "../../../shared/press/press.styles.js";

/** The press area is the host; the drawn tab hangs from its top edge, and swaps to paper under a resting mouse. */
export const McThemeTabStyles = [
  PressBaseStyles,
  css`
    :host {
      position: relative;
      display: block;
    }
    mc-icon-button {
      position: absolute;
      pointer-events: none;
    }
    @media (hover: hover) {
      :host(:hover) mc-icon-button {
        --ib-fill: var(--mc-fill-paper);
        --ib-ink: var(--mc-text-ink);
      }
    }
  `,
];
