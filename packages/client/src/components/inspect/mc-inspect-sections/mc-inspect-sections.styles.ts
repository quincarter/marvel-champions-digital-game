import { css } from "lit";

export const McInspectSectionsStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: var(--inspect-gap, 16px);
    color: var(--mc-text-paper);
  }
  :host([ground="paper"]) {
    color: var(--mc-text-ink);
  }
  .label {
    margin: 0 0 6px;
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    opacity: 0.6;
  }
  .label::first-letter {
    text-transform: uppercase;
  }
  .facts {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .fact {
    margin: 0;
    font-size: var(--inspect-fact, 13px);
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .fact strong {
    color: var(--mc-text-caution);
  }
  :host([ground="paper"]) .fact strong {
    color: var(--mc-text-red);
  }
  :host([ground="paper"]) .label {
    color: var(--mc-text-red);
    opacity: 1;
  }
  .cost-row {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .badge {
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-display);
    font-size: 36px;
    line-height: 1;
  }
  .cost-words {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  .meta {
    font-size: var(--mc-small-10, 10px);
    opacity: 0.6;
  }
  .timing h5 {
    margin: 0 0 2px;
    font-size: 12px;
    font-weight: 700;
  }
  .timing p {
    margin: 0 0 12px;
    font-size: 12px;
    line-height: 1.55;
    opacity: 0.85;
  }
  .note {
    margin: 0;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.4;
    white-space: pre-line;
  }
  .keywords {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .icons {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .icon-head {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .glyph {
    flex: none;
    font-family: var(--mc-font-icons, var(--mc-font-display));
    font-size: 22px;
    line-height: 1;
  }
  .icon-name {
    color: inherit;
    --chip-color: currentColor;
    --chip-font: var(--mc-font-body);
    --chip-weight: 800;
    --chip-size: 13px;
    --chip-pad: 0;
    --chip-tracking: 0.02em;
  }
  .icon-def,
  .icon-note {
    margin: 2px 0 0;
    font-size: 12px;
    line-height: 1.55;
  }
  .icon-def {
    opacity: 0.85;
  }
  .icon-note {
    font-weight: 700;
    padding-left: 8px;
    border-left: 3px solid currentColor;
  }
  .icon.counts .icon-note {
    border-left-color: var(--mc-fill-red);
  }
  .icon.idle .icon-note {
    opacity: 0.7;
    border-left-style: dashed;
  }
  .play {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    min-height: 18px;
    font-size: 12px;
  }
  .play strong {
    min-width: 0;
    text-align: right;
    overflow-wrap: anywhere;
  }
  .play span {
    flex: none;
    opacity: 0.85;
  }
  .empty {
    margin: 0;
    font-size: 13px;
    opacity: 0.75;
  }
`;
