import { css } from "lit";

export const McAdminAddressTestStyles = css`
  :host {
    display: block;
  }
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
  }
  mc-button {
    --mc-button-size: 13px;
    height: 44px;
  }
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.45;
  }
  .quiet {
    opacity: 0.75;
  }
  .error {
    margin-top: 12px;
    color: var(--mc-text-red);
    font-weight: 700;
  }
  .status:empty,
  .error:empty,
  .quiet:empty {
    display: none;
  }
  .status {
    margin-top: 12px;
    font-weight: 700;
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 16px 0 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr);
    align-items: start;
    gap: 12px;
    padding: 10px 12px;
    background: var(--mc-fill-parchment);
    border: 1px solid var(--mc-line-ink);
  }
  .mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 28px;
    padding: 0 8px;
    border: 2px solid var(--mc-line-ink);
    font-size: 13px;
    font-weight: 800;
    color: var(--mc-text-ink-on-hue);
  }
  .ok .mark {
    background: var(--mc-fill-heal);
    color: var(--mc-text-card);
  }
  .check .mark {
    background: var(--mc-fill-caution);
  }
  .failed .mark {
    background: var(--mc-fill-red);
    color: var(--mc-text-card);
  }
  .skipped .mark {
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border-style: dashed;
  }
  .title {
    font-weight: 800;
  }
  .detail {
    margin-top: 2px;
  }
  .when {
    margin-top: 12px;
    overflow-wrap: anywhere;
  }
  .note {
    margin-top: 12px;
    padding: 10px 12px;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-paper);
    font-weight: 600;
  }
  @media (max-width: 479px) {
    li {
      grid-template-columns: minmax(0, 1fr);
      gap: 6px;
    }
    .mark {
      justify-self: start;
    }
  }
`;
