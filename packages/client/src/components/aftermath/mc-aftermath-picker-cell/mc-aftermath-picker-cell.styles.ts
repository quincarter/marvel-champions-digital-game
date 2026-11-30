import { css } from "lit";

export const McAftermathPickerCellStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 4px;
    background: var(--mc-fill-void);
    border: 1px solid color-mix(in srgb, var(--mc-text-paper) 25%, transparent);
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
    content-visibility: auto;
    contain-intrinsic-size: auto 240px;
  }
  :host([selected]) {
    border: 2.5px solid var(--mc-line-caution);
    padding: 2.5px;
  }
  mc-card-art {
    aspect-ratio: 2.5 / 3.5;
    width: 100%;
  }
  .name {
    text-align: center;
    opacity: 0.85;
    font-size: var(--mc-small-11);
    letter-spacing: 0;
    text-transform: none;
    overflow-wrap: anywhere;
  }
  /* The press is the whole control: its words are never the pointer's target (a real pointer on them did not press). */
  .name {
    pointer-events: none;
  }
`;
