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
  .quiet {
    --icon-button-rim: 0px;
    --theme-tab-rim: 0px;
    --icon-button-radius: 8px;
    --icon-button-fill: rgb(244 239 228 / 0.11);
  }
  /*
    The client's download strip (#1486) takes the top of a routed page and moves the page down by this much: the
    floating tab goes down with it. Buttons in a page's own row were measured off the moved page already.
  */
  .floating {
    translate: 0 var(--mc-media-strip-reserve, 0px);
  }
`;
