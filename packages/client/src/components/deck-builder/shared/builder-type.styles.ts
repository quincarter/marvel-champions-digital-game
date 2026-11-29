import { css } from "lit";

/** The deck builder's own type scale, over the shared layers: the small capital label over a group, and the note. */
export const BuilderTypeStyles = css`
  .label {
    font-size: var(--mc-small-10, 10px);
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.6;
    line-height: 1.2;
    margin: 0 0 6px;
  }
  .note {
    font-size: var(--mc-small-11, 11px);
    line-height: 1.35;
    opacity: 0.75;
  }
  [data-stop] {
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
`;
