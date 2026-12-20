import { css } from "lit";

export const McLobbyPeopleStyles = css`
  :host {
    display: block;
    color: var(--mc-text-ink);
  }
  .people {
    list-style: none;
    margin: 8px 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .person {
    box-sizing: border-box;
    padding: 8px 10px;
    border: 1px solid color-mix(in srgb, var(--mc-line-ink) 35%, transparent);
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .top {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
  }
  .name {
    min-width: 0;
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: 15px;
    overflow-wrap: anywhere;
  }
  .role {
    flex: none;
    padding: 2px 6px;
    border: 2px solid var(--mc-line-ink);
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1px;
  }
  .device {
    display: flex;
    gap: 6px;
    align-items: center;
    font-family: var(--mc-font-body);
    font-size: 12px;
    opacity: 0.85;
  }
  .ping {
    display: flex;
    gap: 6px;
    align-items: center;
    font-family: var(--mc-font-body);
    font-size: 12px;
    opacity: 0.85;
  }
  .bars {
    flex: none;
    display: inline-flex;
    align-items: flex-end;
    gap: 2px;
    height: 12px;
  }
  .bars i {
    display: block;
    width: 3px;
    background: color-mix(in srgb, var(--mc-line-ink) 30%, transparent);
  }
  .bars i:nth-child(1) {
    height: 4px;
  }
  .bars i:nth-child(2) {
    height: 8px;
  }
  .bars i:nth-child(3) {
    height: 12px;
  }
  .ping[data-quality="good"] .bars i,
  .ping[data-quality="fair"] .bars i:nth-child(-n + 2),
  .ping[data-quality="poor"] .bars i:nth-child(1) {
    background: var(--mc-line-ink);
  }
  .icon {
    flex: none;
    width: 14px;
    height: 14px;
  }
  .more {
    font-family: var(--mc-font-body);
    font-size: 12px;
    opacity: 0.8;
  }
  .ready {
    align-self: flex-start;
    padding: 1px 5px;
    border: 2px dashed var(--mc-line-ink);
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1px;
    text-transform: uppercase;
  }
  .line {
    font-family: var(--mc-font-body);
    font-size: 13px;
    overflow-wrap: anywhere;
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
  }
  .remove {
    flex: none;
    min-width: 96px;
  }
  .person .remove {
    align-self: flex-start;
    margin-top: 4px;
  }
`;
