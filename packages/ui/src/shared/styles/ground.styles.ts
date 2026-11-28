import { css } from "lit";

/**
 * The grounds a box sits on, as classes: `class="ink"` is ink with paper words (a headline tile, a selected cell),
 * `class="paper"` is parchment with a 2px ink frame (a card, a tile, a panel).
 */
export const GroundStyles = css`
  .ink {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .paper {
    background: var(--mc-fill-parchment);
    border: var(--mc-border-width, 2px) solid var(--mc-line-ink);
  }
`;
