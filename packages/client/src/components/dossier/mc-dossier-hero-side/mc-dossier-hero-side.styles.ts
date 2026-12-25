import { css } from "lit";

export const McDossierHeroSideStyles = css`
  .cards {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 8px;
  }
  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-height: 62px;
    padding: 6px 10px 10px;
    border: 2px solid var(--mc-line-ink);
  }
  .type {
    opacity: 0.55;
  }
  .name {
    font-size: 15px;
    padding-right: 100px;
  }
  .text {
    font-size: var(--mc-small-10);
    opacity: 0.65;
  }
  mc-campaign-mark {
    align-self: flex-start;
  }
  .tag {
    position: absolute;
    top: 4px;
    right: 6px;
    padding: 2px 6px;
    font-weight: 800;
    font-size: var(--mc-small-8);
    letter-spacing: 0.6px;
    background: var(--mc-fill-cost);
    color: var(--mc-text-ink-on-hue);
  }
  .stats-head {
    display: block;
    margin-top: 16px;
  }
  .stats {
    margin-top: 8px;
    background: var(--mc-fill-parchment);
  }
  .stat {
    display: grid;
    grid-template-columns: 110px 72px minmax(0, 1fr);
    align-items: center;
    column-gap: 10px;
    min-height: 40px;
    padding: 6px 10px;
  }
  .value {
    font-size: 16px;
  }
  .stat-note {
    text-align: right;
    font-size: var(--mc-small-9);
    opacity: 0.5;
  }
`;
