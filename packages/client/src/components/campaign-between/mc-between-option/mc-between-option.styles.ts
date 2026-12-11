import { css } from "lit";

export const McBetweenOptionStyles = css`
  :host {
    position: relative;
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 56px;
    padding: 6px 14px 6px 6px;
    background: var(--mc-fill-void);
    border: 1.5px solid color-mix(in srgb, var(--mc-text-paper) 30%, transparent);
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  :host([chosen]) {
    border: 2.5px solid var(--mc-line-caution);
  }
  :host([disabled]) {
    cursor: default;
  }
  mc-card-art {
    flex: none;
    height: 52px;
    aspect-ratio: 2.5 / 3.5;
  }
  .name {
    flex: 1 1 0;
    min-width: 0;
    padding-left: 6px;
    font-size: 15px;
    overflow-wrap: anywhere;
  }
  .tag {
    position: absolute;
    top: -11px;
    right: 8px;
    padding: 2px 8px;
    font-family: var(--mc-font-display);
    letter-spacing: 1px;
    font-size: 11px;
    color: var(--mc-text-ink-on-hue);
    background: var(--mc-fill-caution);
    border: 2px solid var(--mc-line-ink-on-hue);
  }
  /* The press is the whole control: its words are never the pointer's target. */
  .name,
  .tag {
    pointer-events: none;
  }
`;
