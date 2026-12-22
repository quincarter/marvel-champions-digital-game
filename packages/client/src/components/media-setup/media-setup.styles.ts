import { css } from "lit";

/**
 * The look the four first-launch steps share (#1486): a kicker, a Bangers heading, body words, one Hero Red button and
 * a quiet outlined one. Each step lists it after `BaseStyles` and before its own rules.
 */
export const MediaStepStyles = css`
  :host {
    display: block;
    height: 100%;
    color: var(--mc-text-ink);
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 24px 24px 16px;
  }
  .kicker {
    font-size: var(--mc-small-11);
    font-weight: 800;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    color: color-mix(in srgb, var(--mc-text-ink) 60%, transparent);
  }
  h1 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 38px;
    line-height: 0.92;
    letter-spacing: 2px;
    text-transform: uppercase;
    overflow-wrap: anywhere;
  }
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.45;
  }
  .small {
    font-size: 13px;
    line-height: 1.4;
    color: color-mix(in srgb, var(--mc-text-ink) 75%, transparent);
  }
  .actions {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 24px 24px;
  }
  button {
    font: inherit;
    color: inherit;
    cursor: pointer;
    border-radius: var(--mc-radius, 0);
  }
  button:focus-visible {
    outline: 3px solid var(--mc-fill-cost);
    outline-offset: 2px;
  }
  button[disabled] {
    opacity: var(--mc-disabled-alpha, 0.5);
    cursor: default;
  }
  .cta,
  .quiet {
    min-height: 52px;
    border: 3px solid var(--mc-line-ink);
    font-family: var(--mc-font-display);
    font-size: 22px;
    letter-spacing: 2px;
    text-transform: uppercase;
  }
  .cta {
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
  }
  .quiet {
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
  }
  .quiet.plain {
    min-height: 44px;
    border-width: 2.5px;
    background: transparent;
    font-family: var(--mc-font-body);
    font-size: 15px;
    font-weight: 800;
    letter-spacing: 0;
    text-transform: none;
  }
  .ctl {
    position: relative;
    display: flex;
    flex-direction: column;
  }
  .ctl > button {
    flex: 1;
    padding-left: var(--mc-label-shift, 0px);
  }
  @container mc-screen (max-height: 500px) {
    .content {
      padding: 14px 20px 8px;
    }
    h1 {
      font-size: 30px;
    }
    .actions {
      flex-direction: row;
      padding: 8px 20px 14px;
    }
    .actions > * {
      flex: 1;
      min-height: 44px;
    }
  }
`;
