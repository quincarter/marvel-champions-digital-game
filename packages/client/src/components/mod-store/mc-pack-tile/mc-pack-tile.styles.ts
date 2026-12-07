import { css } from "lit";

export const McPackTileStyles = css`
  :host {
    display: block;
    height: 100%;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  mc-media-row {
    height: 100%;
  }
  /* Select mode: a pack that cannot be installed is dimmed; a picked one is outlined (and says so in words). */
  :host([dim]) {
    opacity: 0.5;
    cursor: default;
  }
  :host([checked]) {
    outline: 4px solid var(--mc-fill-red);
    outline-offset: 0;
  }
`;
