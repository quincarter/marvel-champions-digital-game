import { css } from "lit";

export const McExtrasTracksStyles = css`
  :host {
    display: block;
    min-height: 0;
  }
  .scroller {
    height: 100%;
    padding-right: 6px;
  }
  mc-track-row {
    --mc-track-row-height: 54px;
    margin-bottom: 6px;
  }
  mc-empty-state {
    padding: 4px 0;
  }
`;
