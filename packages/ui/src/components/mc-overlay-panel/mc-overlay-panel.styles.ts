import { css } from "lit";

export const McOverlayPanelStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    padding: var(--mc-overlay-margin, 16px);
    /* The old pop-up scrim: 70% ink over the screen under it. */
    background: color-mix(in srgb, var(--mc-fill-ink) calc(var(--mc-dialog-scrim, 70) * 1%), transparent);
  }
  .panel {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    width: 100%;
    max-width: var(--panel-max, 640px);
    height: 100%;
    margin: 0 auto;
    overflow: hidden;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    border: 4px solid var(--mc-fill-paper);
  }
  /* The page's own box-sizing: inherit reads through the slot: it must hand down border-box. */
  slot {
    display: contents;
    box-sizing: border-box;
  }
`;
