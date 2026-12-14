import { css } from "lit";

export const McAdminChoiceStyles = css`
  .label {
    margin-bottom: 4px;
    font-size: 14px;
    font-weight: 700;
    line-height: 1.4;
  }
  .options {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  mc-press-card {
    --press-card-pad: 12px 14px;
    --press-card-on-border: 2px solid var(--mc-line-ink);
    --press-card-on-fill: var(--mc-fill-caution);
    cursor: pointer;
  }
  /* The chosen border is wider than the resting one: the words stay where they are. */
  mc-press-card[selected] {
    --press-card-pad: 11.5px 13.5px;
  }
  mc-press-card:focus-visible {
    outline: 3px solid var(--mc-line-cost);
    outline-offset: 2px;
  }
  .name {
    font-size: 16px;
    font-weight: 800;
    line-height: 1.4;
  }
  .detail {
    margin-top: 2px;
    font-size: 14px;
    line-height: 1.45;
  }
  .intro {
    margin: 0 0 8px;
    font-size: 14px;
    line-height: 1.45;
  }
  p {
    margin: 6px 0 0;
    font-size: 13px;
    line-height: 1.45;
    opacity: 0.75;
  }
`;
