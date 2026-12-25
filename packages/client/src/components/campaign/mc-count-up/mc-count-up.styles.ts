import { css } from "lit";

/**
 * `--mc-count-up` (an `animation` naming `mc-count-up`) runs the count and `--mc-count-hide: 0` hides the number under
 * it; unset, only the number shows. Both are inherited, so a page sets them on itself while it arrives and drops them
 * at once.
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
    /* In a staggered list the count starts with its own row (entrance.styles.ts). */
    animation-delay: calc(var(--mc-enter-row-delay, 0ms) + var(--mc-enter-step, 0) * var(--mc-enter-step-ms, 0ms));
  }
  .real {
    opacity: var(--mc-count-hide, 1);
  }
  .count::after {
    /* The first is for a browser with no alternative text for generated content, which drops the second. */
    content: counter(mc-count);
    content: counter(mc-count) / "";
    position: absolute;
    right: 0;
    bottom: 0;
    opacity: calc(1 - var(--mc-count-hide, 1));
  }
`;
