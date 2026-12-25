import { css } from "lit";

export const McCampaignMarkStyles = css`
  :host {
    display: inline-block;
    flex: none;
    box-sizing: border-box;
    padding: 3px 7px;
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 0.8px;
    line-height: 1.2;
    text-transform: uppercase;
    white-space: nowrap;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
  }
  :host([tone="help"]) {
    background: var(--mc-fill-heal);
    color: var(--mc-text-paper);
  }
  :host([tone="harm"]) {
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
  }
`;
