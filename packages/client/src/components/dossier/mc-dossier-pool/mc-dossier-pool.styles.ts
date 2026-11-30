import { css } from "lit";

export const McDossierPoolStyles = css`
  .box-head {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px 12px 12px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
  }
  .title {
    font-size: 20px;
  }
  .counts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 6px;
  }
  .count {
    padding: 3px 10px;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 0.8px;
    color: var(--mc-text-paper);
    background: var(--mc-fill-ink);
  }
  .count[data-tone="heal"] {
    background: var(--mc-fill-heal);
  }
  .count[data-tone="red"] {
    background: var(--mc-fill-red);
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 16px;
  }
  .slot {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 12px;
    border: 2px dashed color-mix(in srgb, var(--mc-line-ink) 60%, transparent);
  }
  .slot-name {
    font-size: 14px;
    opacity: 0.6;
  }
  .slot .note {
    font-size: var(--mc-small-10);
    opacity: 0.45;
  }
  .row {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: 10px;
    min-width: 0;
    padding: 6px 10px 6px 18px;
    background: var(--mc-fill-card);
    border: 2px solid var(--mc-line-ink);
  }
  .row::before {
    content: "";
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 6px;
    background: var(--mc-fill-red);
  }
  .row[data-helps="yes"]::before {
    background: var(--mc-fill-heal);
  }
  mc-card-art {
    flex: none;
    width: 56px;
    height: 56px;
    align-self: center;
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .name {
    font-size: 15px;
  }
  .dest {
    opacity: 0.75;
  }
  .source {
    font-size: var(--mc-small-9);
    opacity: 0.5;
  }
  .badge-tag {
    flex: none;
    padding: 3px 8px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 0.8px;
    color: var(--mc-text-paper);
    background: var(--mc-fill-red);
  }
  .badge-tag[data-helps="yes"] {
    background: var(--mc-fill-heal);
  }
  .legend {
    margin: 8px 0 0;
  }
`;
