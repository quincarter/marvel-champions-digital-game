import { css } from "lit";

export const McAdminPeopleViewStyles = css`
  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  mc-search-field {
    flex: 1 1 260px;
    min-height: 44px;
    background: var(--mc-fill-card);
  }
  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  mc-chip {
    --chip-font: var(--mc-font-body);
    --chip-size: 12px;
    --chip-weight: 800;
    --chip-tracking: 1px;
    --chip-pad: 14px;
    --chip-fill: var(--mc-fill-paper);
    --chip-on-fill: var(--mc-fill-caution);
    --chip-on-color: var(--mc-text-ink-on-hue);
  }
  mc-chip:focus-visible {
    outline: 3px solid var(--mc-line-cost);
    outline-offset: 2px;
  }
  .note {
    margin: 0;
    font-size: 14px;
    line-height: 1.45;
    opacity: 0.75;
  }
`;
