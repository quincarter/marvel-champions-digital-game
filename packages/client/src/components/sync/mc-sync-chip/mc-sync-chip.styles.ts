import { css } from "lit";

/**
 * The status in quiet small capitals, then the button: a rim in the text's own colour (ink on paper, paper on the phone's
 * ink ground) holding the refresh mark and "Sync now", 44px tall. The button wraps under the words when it must.
 */
export const McSyncChipStyles = css`
  :host {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 4px 10px;
    min-width: 0;
    color: var(--sync-chip-text, var(--title-text, var(--mc-text-ink)));
  }
  .status {
    min-width: 0;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    line-height: 1.2;
    text-transform: uppercase;
    overflow-wrap: anywhere;
    opacity: 0.7;
  }
  :host([attention]) .status {
    opacity: 1;
    color: var(--sync-chip-attention, currentColor);
  }
  .button {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 44px;
    padding: 0 12px 0 10px;
    border: 2px solid currentColor;
    font-weight: 700;
    font-size: 11px;
    line-height: 1;
    white-space: nowrap;
    transition: background-color 120ms ease;
  }
  :host(:not([disabled]):hover) .button {
    background: color-mix(in srgb, currentColor 12%, transparent);
  }
  /* Unavailable (a sync running, or the cooldown after one): dimmed, kept in place. */
  :host([disabled]) .button {
    opacity: var(--mc-disabled-alpha, 0.5);
  }
  :host([disabled]) {
    cursor: default;
  }
  .mark {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* The mark turns while a sync runs (and once after a press), at full strength even while the button is dimmed. */
  :host([spinning]) .button {
    opacity: 1;
  }
  :host([spinning]) .mark {
    animation: mc-sync-spin 900ms linear infinite;
  }
  @keyframes mc-sync-spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :host([spinning]) .mark {
      animation-duration: 2700ms;
    }
  }
`;
