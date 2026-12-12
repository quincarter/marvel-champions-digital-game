import { css } from "lit";

/**
 * One row per group: the label in its own column (`--mc-links-label`, shared with `mc-pack-web-links`), then a grid of
 * tiles that fills the rest. Narrower than 520px the label sits on its own line above the tiles.
 */
export const McPackLinksStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    container-type: inline-size;
    --mc-links-label: 88px;
  }
  .group {
    display: grid;
    grid-template-columns: var(--mc-links-label) minmax(0, 1fr);
    align-items: start;
    gap: 6px;
    min-width: 0;
  }
  .label {
    padding-top: 14px;
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
    gap: 6px;
    min-width: 0;
  }
  @container (max-width: 520px) {
    .group {
      grid-template-columns: minmax(0, 1fr);
      gap: 4px;
    }
    .label {
      padding-top: 0;
    }
    .tiles {
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    }
  }
  /* A pack the store does not offer: its name (or id), not pressable. */
  .plain {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding: 4px 8px;
    box-sizing: border-box;
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    letter-spacing: 0.6px;
    overflow-wrap: anywhere;
    opacity: 0.6;
    outline: 2px dashed var(--mc-line-ink);
    outline-offset: -2px;
  }
`;
