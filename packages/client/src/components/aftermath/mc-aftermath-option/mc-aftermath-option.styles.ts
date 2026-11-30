import { css } from "lit";

export const McAftermathOptionStyles = css`
  :host {
    position: relative;
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 76px;
    padding: 6px 14px 6px 6px;
    background: var(--mc-fill-void);
    border: 1.5px solid color-mix(in srgb, var(--mc-text-paper) 30%, transparent);
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  :host([selected]) {
    border: 2.5px solid var(--mc-line-caution);
  }
  :host([disabled]) {
    cursor: default;
  }
  :host([taken]) .text,
  :host([taken]) mc-card-art {
    opacity: 0.5;
  }
  mc-card-art {
    flex: none;
    height: 62px;
    aspect-ratio: 2.5 / 3.5;
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .name {
    font-size: 16px;
  }
  .effect {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    opacity: 0.85;
  }
  .tag {
    position: absolute;
    top: -12px;
    right: 8px;
    padding: 3px 8px;
    font-family: var(--mc-font-display);
    letter-spacing: 1px;
    font-size: 11px;
    color: var(--mc-text-ink-on-hue);
    background: var(--mc-fill-caution);
    border: 2px solid var(--mc-line-ink-on-hue);
  }
  .with {
    position: absolute;
    top: 10px;
    right: 10px;
    font-size: var(--mc-small-10);
  }
  /* The press is the whole control: its words are never the pointer's target (a real pointer on them did not press). */
  .text,
  .tag,
  .with {
    pointer-events: none;
  }
`;
