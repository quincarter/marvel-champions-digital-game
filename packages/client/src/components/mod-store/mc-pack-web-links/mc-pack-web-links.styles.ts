import { css } from "lit";

/** The heading in its own column (like `mc-pack-links`' groups; above the buttons where narrow), the buttons wrapping beside it. */
export const McPackWebLinksStyles = css`
  :host {
    display: grid;
    grid-template-columns: 88px minmax(0, 1fr);
    align-items: start;
    gap: 4px 6px;
    min-width: 0;
    container-type: inline-size;
  }
  .label {
    padding-top: 14px;
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 8px;
    min-width: 0;
  }
  @container (max-width: 520px) {
    :host {
      grid-template-columns: minmax(0, 1fr);
    }
    .label {
      padding-top: 0;
    }
  }
  /* The address a refused link would have opened: plain text the player can select and copy. */
  .refused {
    grid-column: 1 / -1;
    font-size: var(--mc-small-11, 11px);
    overflow-wrap: anywhere;
    user-select: text;
    -webkit-user-select: text;
  }
  mc-button {
    flex: 0 1 auto;
    min-height: 44px;
    max-width: 100%;
    /* Inherited by the label: a host longer than the line has no other place to break, and its end is the site's own name. */
    overflow-wrap: anywhere;
    --mc-button-size: 12px;
  }
`;
