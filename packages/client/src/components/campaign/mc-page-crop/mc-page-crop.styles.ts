import { css } from "lit";

export const McPageCropStyles = css`
  :host {
    position: relative;
    display: block;
    overflow: hidden;
    min-width: 0;
    min-height: 0;
  }
  img {
    position: absolute;
    max-width: none;
    height: auto;
    user-select: none;
    pointer-events: none;
  }
  :host([grayscale]) img {
    filter: grayscale(1);
  }
`;
