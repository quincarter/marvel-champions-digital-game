import { css } from "lit";

/** Your stats' own type scale, over the shared layers: a name in Bangers, the small capitals caption and the body line. */
export const StatsTypeStyles = css`
  .display {
    font-family: var(--mc-font-display);
    letter-spacing: 1px;
    text-transform: uppercase;
    line-height: 1;
  }
  .caption {
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    line-height: 1.2;
  }
  .body {
    font-size: 13px;
    line-height: 1.3;
    opacity: 0.9;
  }
`;
