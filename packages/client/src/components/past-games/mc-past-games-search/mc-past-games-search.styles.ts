import { css } from "lit";

/**
 * The row is the shared `mc-search-bar` (the export button in its `start` slot, then the field). Narrow, the field takes a
 * whole line (its flex basis is 100% and the bar wraps), so the button sits over it; with room for both (the element's own
 * width, a container query) the basis is 0% again and they share one line.
 */
export const McPastGamesSearchStyles = css`
  :host {
    display: block;
    container-type: inline-size;
  }
  mc-search-bar {
    --search-bar-height: 44px;
    --search-bar-gap: 6px;
    --search-bar-field-basis: 100%;
  }
  .buttons {
    display: flex;
    gap: 6px;
    width: 100%;
  }
  mc-button {
    display: block;
    height: 44px;
    flex: 1 1 0;
    min-width: 0;
    max-width: 340px;
    --mc-button-size: 13px;
  }
  @container (min-width: 720px) {
    mc-search-bar {
      --search-bar-gap: 10px;
      --search-bar-field-basis: 0%;
    }
    .buttons {
      flex: none;
      width: auto;
    }
    mc-button {
      flex: none;
      width: 240px;
    }
  }
`;
