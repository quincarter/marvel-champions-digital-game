import { css } from "lit";

/**
 * A scrolling region (`class="scroller"`): native scrolling, contained, with the lists' ink scrollbar (a 12% ink track,
 * a 60% ink thumb; ui/virtual-list.ts).
 */
export const ScrollerStyles = css`
  .scroller {
    outline: none;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .scroller::-webkit-scrollbar {
    width: var(--mc-scrollbar-width, 6px);
  }
  .scroller::-webkit-scrollbar-track {
    background: color-mix(in srgb, var(--mc-fill-ink) 12%, transparent);
  }
  .scroller::-webkit-scrollbar-thumb {
    background: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent);
  }
  @supports not selector(::-webkit-scrollbar) {
    .scroller {
      scrollbar-width: thin;
      scrollbar-color: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent)
        color-mix(in srgb, var(--mc-fill-ink) 12%, transparent);
    }
  }
`;
