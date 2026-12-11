import { css } from "lit";

/** A wrapping row of quiet buttons, the group's heading first (like `mc-pack-links`' groups). */
export const McPackWebLinksStyles = css`
  :host {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    min-width: 0;
  }
  .label {
    flex: none;
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  /* The address a refused link would have opened: plain text the player can select and copy. */
  .refused {
    flex: 1 1 100%;
    font-size: var(--mc-small-11, 11px);
    overflow-wrap: anywhere;
    user-select: text;
    -webkit-user-select: text;
  }
  mc-button {
    flex: none;
    min-height: 44px;
    max-width: 100%;
    --mc-button-size: 12px;
  }
`;
