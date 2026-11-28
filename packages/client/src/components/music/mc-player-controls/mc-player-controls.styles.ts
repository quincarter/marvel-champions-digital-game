import { css } from "lit";

export const McPlayerControlsStyles = css`
  :host {
    display: block;
  }
  .row {
    display: flex;
    gap: 8px;
    height: 40px;
  }
  .row + .row {
    margin-top: 8px;
  }
  mc-popup-button {
    flex: 1;
  }
  :host([slider]) .pause mc-popup-button {
    /* Room for the key glyph and the word (SPACE, PAUSE) with air to the button's right edge. */
    flex: 0 0 156px;
  }
  slot {
    display: none;
  }
  :host([slider]) slot {
    display: block;
    flex: 1;
    min-width: 0;
  }
`;
