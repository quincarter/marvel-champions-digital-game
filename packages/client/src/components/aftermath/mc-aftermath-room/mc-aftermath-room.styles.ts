import { css } from "lit";

export const McAftermathRoomStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 14px;
    border: 1px dashed color-mix(in srgb, var(--mc-text-paper) 35%, transparent);
    background: color-mix(in srgb, var(--mc-text-paper) 5%, transparent);
  }
  .heading {
    margin: 0;
  }
  .seats,
  .marks {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .seat {
    display: grid;
    grid-template-columns: minmax(96px, 150px) minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 12px;
    row-gap: 6px;
  }
  .hero {
    min-width: 0;
    font-size: 18px;
    overflow-wrap: anywhere;
  }
  .line {
    min-width: 0;
  }
  .seat[data-tone="waiting"] .line,
  .seat[data-tone="away"] .line {
    font-style: italic;
  }
  .seat[data-tone="away"] .line {
    color: var(--mc-line-caution);
  }
  .seat[data-tone="done"] .line {
    opacity: 0.7;
  }
  .actions,
  .candidates {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .candidates {
    grid-column: 1 / -1;
  }
  .action {
    min-width: 0;
    height: 40px;
  }
  .proposal {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-top: 10px;
    border-top: 1px dashed color-mix(in srgb, var(--mc-text-paper) 25%, transparent);
  }
  .proposal p {
    margin: 0;
  }
  .picked {
    font-weight: 800;
  }
  .marks {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 6px 14px;
  }
  .mark[data-tone="wait"] {
    color: var(--mc-line-caution);
    font-weight: 800;
  }
  .mark[data-tone="none"] {
    opacity: 0.6;
  }
  .note {
    margin: 0;
  }
  @container mc-screen (max-width: 640px) {
    :host {
      padding: 10px;
    }
    .seat {
      grid-template-columns: minmax(0, 1fr);
    }
    .actions .action {
      flex: 1 1 100%;
    }
  }
`;
