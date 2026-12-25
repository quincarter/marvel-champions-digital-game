import { css } from "lit";

/**
 * `--mc-count-up` (an `animation` naming `mc-count-up`) runs the count and `--mc-count-hide: 0` hides the number under it;
 * unset, only the number shows. Both are inherited, so a page sets them on itself while it arrives and drops them at once.
 */
export const McCountUpStyles = css`
  @keyframes mc-count-up {
    from {
      --mc-count-now: 0;
    }
  }
  :host {
    white-space: nowrap;
  }
  .count {
    --mc-count-now: var(--mc-count-to);
    position: relative;
    display: inline-block;
    counter-reset: mc-count var(--mc-count-now);
    animation: var(--mc-count-up, none);
  }
  .real {
    opacity: var(--mc-count-hide, 1);
  }
  .count::after {
    content: counter(mc-count) / "";
    position: absolute;
    right: 0;
    bottom: 0;
    opacity: calc(1 - var(--mc-count-hide, 1));
  }
`;
