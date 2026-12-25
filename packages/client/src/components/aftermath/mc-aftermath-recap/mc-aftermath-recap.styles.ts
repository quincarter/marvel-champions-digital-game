import { css } from "lit";

export const McAftermathRecapStyles = css`
  .heading {
    margin: 0 0 12px;
    padding-bottom: 6px;
    font-size: 24px;
    border-bottom: 3px solid var(--mc-heading-rule, var(--mc-fill-red));
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .groups {
    display: grid;
    gap: 12px;
  }
  .group {
    background: color-mix(in srgb, var(--mc-text-paper) 9%, var(--mc-fill-ink));
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 12px;
    align-items: center;
    padding: 10px 12px;
    border-left: 5px solid var(--mc-fill-caution);
  }
  .row[data-tone="help"] {
    border-left-color: var(--mc-fill-heal);
  }
  .row[data-tone="harm"] {
    border-left-color: var(--mc-fill-red);
  }
  .row + .row {
    border-top: 1px solid color-mix(in srgb, var(--mc-text-paper) 18%, transparent);
  }
  .what {
    font-weight: 800;
    font-size: 15px;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .what::first-letter {
    text-transform: uppercase;
  }
  .count {
    font-size: 20px;
  }
  .next,
  .why {
    margin: 0;
    font-size: 13px;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .next {
    grid-column: 1 / -1;
  }
  .why {
    padding: 8px 12px 10px 17px;
    border-top: 1px dashed color-mix(in srgb, var(--mc-text-paper) 25%, transparent);
  }
  .cite {
    white-space: nowrap;
    opacity: 0.75;
  }
  /* Each box's marks land just after the box itself. */
  mc-campaign-mark {
    animation: var(--mc-enter-mark, none);
    animation-delay: calc(
      var(--mc-enter-row-delay, 0ms) + var(--mc-enter-step, 0) * var(--mc-enter-step-ms, 0ms) + 160ms
    );
  }
`;
