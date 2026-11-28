import { css } from "lit";

/**
 * Layer 1 of a component's styles: the box model, the body font and font smoothing. First in a component's
 * `static styles` array, so every later layer and its own rules win over it.
 */
export const BaseStyles = css`
  :host {
    box-sizing: border-box;
    font-family: var(--mc-font-body);
    -webkit-font-smoothing: antialiased;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
`;
