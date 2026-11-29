import { css } from "lit";

/** The set tiles and Set up the table share this type scale, over the shared layers: a name in Bangers shrunk by its width, a label, a meta line. */
export const SetTypeStyles = css`
  .name {
    font-family: var(--mc-font-display);
    letter-spacing: 2px;
    text-transform: uppercase;
    font-size: var(--name-size, 15px);
    line-height: 1.15;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .label {
    font-size: var(--mc-small-10, 10px);
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.7;
    line-height: 1.2;
  }
  .meta {
    font-size: 13px;
    line-height: 1.2;
    opacity: 0.8;
  }
`;
