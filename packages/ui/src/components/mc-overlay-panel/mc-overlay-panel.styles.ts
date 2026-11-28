import { css } from "lit";

/** The frame itself is the dialog's `panel` variant; this only sizes the host the dialog fills. */
export const McOverlayPanelStyles = css`
  :host {
    position: relative;
    display: block;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
  }
  /* The page's own box-sizing: inherit reads through this slot: it must hand down border-box, or a full-width column with
     padding is wider than the panel (the old frame set it on its slot too). */
  slot {
    display: contents;
    box-sizing: border-box;
  }
`;
