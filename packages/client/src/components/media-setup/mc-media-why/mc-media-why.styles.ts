import { css } from "lit";

export const McMediaWhyStyles = css`
  .stamp {
    align-self: flex-start;
    padding: 4px 9px;
    border: 3px solid var(--mc-line-ink);
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    font-family: var(--mc-font-display);
    font-size: 15px;
    letter-spacing: 1.2px;
    text-transform: uppercase;
  }
  p.lead {
    font-size: 15px;
  }
  .compare {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 16px;
    border: 3px solid var(--mc-line-ink);
    background: var(--mc-fill-card);
  }
  .row {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .label {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
    font-size: var(--mc-small-12);
    font-weight: 800;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    color: color-mix(in srgb, var(--mc-text-ink) 60%, transparent);
  }
  .size {
    font-family: var(--mc-font-display);
    font-size: 20px;
    font-weight: 400;
    letter-spacing: 1px;
    color: var(--mc-text-ink);
  }
  .size.good {
    color: var(--mc-text-heal);
  }
  .track {
    display: flex;
    height: 14px;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-parchment);
  }
  .track.before {
    background: var(--mc-fill-spent);
  }
  .track .fill {
    width: var(--mc-media-share, 100%);
    background: var(--mc-fill-heal);
  }
  .points {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 14px;
    line-height: 1.4;
  }
  .points li {
    display: flex;
    gap: 10px;
  }
  .tick {
    font-weight: 800;
    color: var(--mc-text-heal);
  }
`;
