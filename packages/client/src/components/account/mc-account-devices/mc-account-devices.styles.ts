import { css } from "lit";

export const McAccountDevicesStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
    max-width: 640px;
  }
  h2 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-size: 24px;
    letter-spacing: 0.04em;
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    padding: 10px 12px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
    border-radius: var(--mc-radius);
  }
  .text {
    flex: 1 1 200px;
    min-width: 0;
  }
  .name {
    font-weight: 700;
    overflow-wrap: anywhere;
  }
  .meta {
    font-size: 13px;
    opacity: 0.8;
  }
  .badge {
    font-family: var(--mc-font-display);
    font-size: 12px;
    letter-spacing: 0.06em;
    padding: 2px 8px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    border-radius: var(--mc-radius);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  mc-button {
    --mc-button-min-height: 44px;
    --mc-button-size: 14px;
  }
  mc-text-field {
    flex: 1 1 200px;
    min-width: 0;
    height: 48px;
  }
  /* Delete my account: set apart at the bottom, in the red deep tokens (mc-button reads these three locally). */
  .danger-zone {
    max-width: 440px;
    margin-top: 16px;
    padding-top: 16px;
    border-top: 2px solid var(--mc-line-ink);
  }
  mc-button.danger {
    --fill: var(--mc-fill-red-deep);
    --ink: var(--mc-text-paper);
    --line: var(--mc-line-red-deep);
  }
  .page-actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-width: 440px;
  }
`;
