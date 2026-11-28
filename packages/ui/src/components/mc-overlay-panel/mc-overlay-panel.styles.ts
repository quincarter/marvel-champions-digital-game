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
`;
