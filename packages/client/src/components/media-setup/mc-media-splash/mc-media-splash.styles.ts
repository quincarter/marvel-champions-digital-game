import { css } from "lit";

export const McMediaSplashStyles = css`
  .content {
    padding-top: 28px;
    gap: 18px;
  }
  h1 {
    font-size: 44px;
  }
  .progress {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .headline {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
    font-family: var(--mc-font-display);
    letter-spacing: 1px;
  }
  .pct {
    font-size: 40px;
    line-height: 0.9;
  }
  .done {
    font-size: 20px;
  }
  .bar {
    display: flex;
    height: 28px;
    border: 3px solid var(--mc-line-ink);
    background: var(--mc-fill-parchment);
  }
  .bar .fill {
    width: var(--mc-media-done, 0%);
    background: var(--mc-fill-red);
  }
  .meta {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    min-height: 1.2em;
    font-size: 13px;
    font-weight: 700;
    color: color-mix(in srgb, var(--mc-text-ink) 75%, transparent);
  }
  .now {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 12px 14px;
    border: 3px solid var(--mc-line-ink);
    background: var(--mc-fill-card);
  }
  .now .label {
    font-size: var(--mc-small-11);
    font-weight: 800;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    color: color-mix(in srgb, var(--mc-text-ink) 60%, transparent);
  }
  .now .current {
    font-family: var(--mc-font-display);
    font-size: 24px;
    letter-spacing: 1.5px;
    line-height: 0.95;
    text-transform: uppercase;
    overflow-wrap: anywhere;
  }
  .parts {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
    border: 2.5px solid var(--mc-line-ink);
  }
  .part {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border-bottom: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-card);
  }
  .part:last-child {
    border-bottom: 0;
  }
  .part[data-status="queued"] {
    background: var(--mc-fill-parchment);
  }
  .dot {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-card);
    font-size: 13px;
    font-weight: 800;
  }
  .part[data-status="done"] .dot {
    background: var(--mc-fill-heal);
    color: var(--mc-text-paper);
  }
  .part[data-status="active"] .dot {
    background: var(--mc-fill-ink);
  }
  .part[data-status="queued"] .dot {
    border-style: dashed;
  }
  .part[data-status="failed"] .dot {
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
  }
  .text {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .name {
    font-size: 14px;
    font-weight: 800;
  }
  .state {
    font-size: 12px;
    color: color-mix(in srgb, var(--mc-text-ink) 75%, transparent);
  }
  .size {
    font-family: var(--mc-font-display);
    font-size: 18px;
    letter-spacing: 1px;
    white-space: nowrap;
  }
  .failure {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 10px 12px;
    border: 3px solid var(--mc-line-ink);
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    font-size: 13px;
    line-height: 1.4;
  }
  .failure button {
    align-self: flex-start;
    min-height: 40px;
    padding: 0 16px;
    border: 2.5px solid var(--mc-line-ink);
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-display);
    font-size: 18px;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }
  .actions {
    gap: 8px;
    padding-top: 8px;
  }
  .actions .small {
    text-align: center;
  }
  @container mc-screen (max-height: 500px) {
    h1 {
      font-size: 32px;
    }
    .content {
      gap: 12px;
      padding-top: 14px;
    }
  }
`;
