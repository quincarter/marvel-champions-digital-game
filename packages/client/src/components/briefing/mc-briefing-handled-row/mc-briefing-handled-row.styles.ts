import { css } from "lit";

export const McBriefingHandledRowStyles = css`
  :host {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 10px 0;
    min-width: 0;
  }
  /* A filled disc with the mark in it: the shape says it as well as the colour. */
  .mark {
    flex: none;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    font-size: 14px;
    color: var(--mc-text-on-hue, var(--mc-text-paper));
  }
  .mark.done {
    background: var(--mc-fill-heal);
  }
  .mark.later {
    background: var(--mc-fill-cost);
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .title {
    font-weight: 800;
    font-size: 15px;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .detail {
    font-size: 14px;
    line-height: 1.4;
    font-weight: 600;
    opacity: 0.85;
    overflow-wrap: anywhere;
  }
  .citation {
    flex: none;
    max-width: 90px;
    padding-top: 2px;
    text-align: right;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
`;
