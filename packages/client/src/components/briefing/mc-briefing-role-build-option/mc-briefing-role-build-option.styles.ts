import { css } from "lit";

export const McBriefingRoleBuildOptionStyles = css`
  :host {
    display: block;
    min-width: 0;
  }
  .rec {
    display: flex;
    gap: 12px;
    padding: 8px 8px 8px 0;
    --thumb-width: 104px;
  }
  /* The picture keeps its card shape when the words beside it are taller. */
  .rec .art {
    align-self: flex-start;
  }
  .rec-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .tag {
    align-self: flex-start;
    padding: 0 6px;
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1.2px;
    line-height: 18px;
  }
  .rec-name {
    margin-top: 2px;
    font-weight: 800;
    font-size: 14px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .reason {
    font-size: var(--mc-small-11);
    line-height: 1.45;
    opacity: 0.75;
  }
  .rec-buttons {
    display: flex;
    gap: 6px;
    margin-top: auto;
  }
  .rec-buttons mc-button {
    flex: 1;
    height: 40px;
  }
  .cell {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    padding: 2px 0;
    --thumb-width: 100%;
  }
  .cell .art {
    width: 100%;
  }
  .read-block {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding-top: 2px;
  }
  .read {
    inset: 0;
  }
  .cell-name {
    font-weight: 800;
    font-size: var(--mc-small-11);
    line-height: 1.25;
    min-height: 3.7em;
    overflow-wrap: anywhere;
  }
  .cell-cost {
    font-size: var(--mc-small-10);
    opacity: 0.75;
  }
  .cell mc-button {
    height: 36px;
  }
`;
