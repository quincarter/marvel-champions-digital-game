import { css } from "lit";

export const McInspectNoticeStyles = css`
  :host {
    display: block;
    color: inherit;
  }
  .box {
    padding: 12px;
    border: 3px solid var(--mc-line-red);
    background: color-mix(in srgb, var(--mc-fill-red) 20%, transparent);
  }
  .heading {
    margin: 0 0 6px;
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  .text {
    margin: 0;
    font-size: 13px;
    line-height: 1.45;
  }
  .line {
    margin: 4px 0 0;
    font-size: 13px;
    font-weight: 700;
  }
  :host([tone="yes"]) .box {
    border-color: var(--mc-line-heal);
    background: color-mix(in srgb, var(--mc-fill-heal) 28%, transparent);
  }
  :host([tone="plain"]) .box {
    border-color: color-mix(in srgb, currentColor 35%, transparent);
    background: transparent;
  }
  :host([tone="yes"]) .text,
  :host([tone="red"]) .text {
    font-size: 15px;
    font-weight: 700;
  }
  :host([tone="blue"]) .box {
    border-color: var(--mc-line-cost);
    background: color-mix(in srgb, var(--mc-fill-cost) 20%, transparent);
  }
  /* Ink on the caution amber on either ground. */
  :host([tone="caution"]) .box {
    background: var(--mc-fill-caution);
    border-color: var(--mc-text-ink-on-hue);
    color: var(--mc-text-ink-on-hue);
  }
  :host([tone="team"]) .box {
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
  }
  :host([tone="team-quiet"]) .box {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .link {
    --chip-color: currentColor;
    --chip-size: 12px;
    --chip-height: 44px;
    margin-top: 4px;
    display: block;
    text-decoration: underline;
  }
`;
