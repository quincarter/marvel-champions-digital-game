import { css } from "lit";

export const McHintButtonStyles = css`
  :host {
    display: block;
    position: relative;
    /* The tap-height floor, hugging or not: a bar's end slot or a flex row can size a hint button's host from its
       content, and the button inside takes its height from this box. --mc-button-min-height: 0 opts a compact one out. */
    min-block-size: var(--mc-button-min-height, 44px);
  }
  mc-button {
    width: 100%;
    height: 100%;
    min-block-size: var(--mc-button-min-height, 44px);
  }
  /* The glyph hangs at the button's left inside its edge; the word centres in the room that is left. */
  mc-glyph {
    position: absolute;
    left: 8px;
    top: 50%;
    transform: translateY(-50%);
    pointer-events: none;
  }
`;
