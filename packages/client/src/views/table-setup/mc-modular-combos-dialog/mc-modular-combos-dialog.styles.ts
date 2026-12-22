import { css } from "lit";

export const McModularCombosDialogStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .body {
    margin: 0 0 12px;
    font-size: 15px;
    line-height: 1.4;
    opacity: 0.9;
  }
  mc-text-field {
    height: 52px;
  }
  .problem {
    margin: 10px 0 0;
    font-size: 15px;
    font-weight: 700;
  }
  .rows {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 6px 12px;
    align-items: center;
    padding: 10px 0;
    border-top: 1.5px solid color-mix(in srgb, var(--mc-line-ink) 35%, transparent);
  }
  .row:first-child {
    border-top: none;
    padding-top: 0;
  }
  .name {
    font-size: 16px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }
  .meta {
    margin-top: 2px;
    font-size: 13px;
    line-height: 1.35;
    opacity: 0.8;
    overflow-wrap: anywhere;
  }
  .actions {
    display: grid;
    grid-template-columns: 96px 96px;
    gap: 8px;
    height: 44px;
  }
  .empty {
    margin: 0;
    font-size: 15px;
    opacity: 0.8;
  }
  .buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    height: 48px;
  }
  .buttons.one {
    grid-template-columns: 1fr;
  }
  @container mc-screen (max-width: 520px) {
    .row {
      grid-template-columns: minmax(0, 1fr);
    }
    .actions {
      grid-template-columns: 1fr 1fr;
    }
  }
`;
