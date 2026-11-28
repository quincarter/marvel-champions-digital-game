import { css } from "lit";

/** Pause's own type scale, over the shared layers: a small capitals label. */
export const PauseTypeStyles = css`
  .label {
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
`;
