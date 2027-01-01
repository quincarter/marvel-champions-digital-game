import { css } from "lit";

export const McSagaTileStyles = css`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 2px;
    box-sizing: border-box;
    min-width: 0;
    min-height: 100px;
    padding: 11px;
    overflow: hidden;
    cursor: pointer;
    container-type: size;
    /* The tile's own ground: a shade warmer than ink, as the design canvas has it. */
    background: #0b0906;
    color: var(--mc-text-paper);
    background-image: radial-gradient(color-mix(in srgb, var(--mc-text-paper) 10%, transparent) 1px, transparent 1.4px);
    background-size: 6px 6px;
  }
  .art {
    position: absolute;
    inset: 0;
  }
  .dim {
    position: absolute;
    inset: 0;
    background: #0b0906;
    opacity: 0.5;
  }
  .title,
  .name,
  .chips {
    position: relative;
  }
  .code {
    position: absolute;
    left: 11px;
    right: 11px;
    top: 9px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1px;
    opacity: 0.5;
  }
  .title {
    font-family: var(--mc-font-display);
    font-size: min(46px, 24cqmin);
    line-height: 1;
    letter-spacing: 1px;
  }
  .name {
    font-family: var(--mc-font-display);
    font-size: min(20px, 10cqw);
    line-height: 1.05;
    letter-spacing: 1px;
    margin-bottom: 12px;
    overflow-wrap: anywhere;
  }
  .chips {
    display: flex;
    gap: 6px;
    align-items: center;
    min-width: 0;
  }
  .chip {
    --stamp-height: 19px;
    --stamp-pad: 7px;
    --stamp-size: 9px;
    white-space: normal;
    height: auto;
    min-height: 19px;
  }
  .chip.short {
    display: none;
  }
  /* A narrow tile (a phone's two-column grid): the chip gives way to its short form beside the ADJUSTED flag. */
  @container (max-width: 200px) {
    .chips[data-adjusted] .chip:not(.short) {
      display: none;
    }
    .chips[data-adjusted] .chip.short {
      display: inline-flex;
    }
  }
  .flag {
    --stamp-height: 19px;
    --stamp-pad: 7px;
    flex: none;
  }
  :host([sealed])::after {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--mc-fill-ink);
    opacity: 0.4;
    pointer-events: none;
  }
  :host([selected])::before {
    content: "";
    position: absolute;
    inset: 2px;
    border: 4px solid var(--mc-fill-red);
    box-shadow: inset 0 0 0 2px var(--mc-text-paper);
    pointer-events: none;
    z-index: 1;
  }
`;
