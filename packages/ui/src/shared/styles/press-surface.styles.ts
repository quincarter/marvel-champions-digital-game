import { css } from "lit";

/**
 * A focus stop that is pressed: the pointer cursor, no text selection or touch callout, no tap flash. For a host
 * marked `data-stop`; a host that is always pressable adds `PressHostStyles`.
 */
export const PressSurfaceStyles = css`
  :host([data-stop]) {
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
`;

/** A host that is always a press target, with or without a `data-stop`. */
export const PressHostStyles = css`
  :host {
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
`;
