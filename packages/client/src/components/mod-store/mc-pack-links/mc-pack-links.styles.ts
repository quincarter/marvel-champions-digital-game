import { css } from "lit";

/** A wrapping row of small tiles per group, the group's label first; groups sit side by side while there is room. */
export const McPackLinksStyles = css`
  :host {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 18px;
    min-width: 0;
  }
  .group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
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
  mc-pack-link {
    max-width: 200px;
  }
  /* A pack the store does not list: its id, not pressable. */
  .plain {
    padding: 4px 8px;
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    letter-spacing: 0.6px;
    opacity: 0.6;
    outline: 2px dashed var(--mc-line-ink);
    outline-offset: -2px;
  }
`;
