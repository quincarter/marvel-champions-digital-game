import { css } from "lit";

/** One layer over every screen's page: it takes no press itself, only its buttons do. */
export const McChromeLayerStyles = css`
  :host {
    position: absolute;
    inset: 0;
    display: block;
    pointer-events: none;
    z-index: 2000;
  }
  .slot {
    position: absolute;
    pointer-events: auto;
  }
`;
