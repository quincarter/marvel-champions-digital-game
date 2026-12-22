import { css } from "lit";

/**
 * Columns while there is room for them; under 640px of its own width each row is a card with its title, a line of facts
 * and its stamp. Both are the one table: only the layout changes, and the roles in the template keep it a table.
 */
export const McDataTableStyles = css`
  :host {
    display: block;
    container-type: inline-size;
    font-size: 14px;
    line-height: 1.4;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
  }
  th,
  td {
    padding: 10px 16px 10px 0;
    vertical-align: middle;
    /* A long token breaks only when it alone overflows, so a short name never splits mid-word to make room. */
    overflow-wrap: break-word;
  }
  thead th {
    padding-block: 8px;
    border-bottom: 2px solid var(--mc-line-ink);
    font-size: 13px;
    font-weight: 800;
    overflow-wrap: normal;
  }
  tbody th {
    font-weight: 700;
  }
  tbody tr + tr > * {
    border-top: 1px solid color-mix(in srgb, var(--mc-line-ink) 22%, transparent);
  }
  a {
    color: inherit;
  }
  [tabindex="-1"]:focus {
    outline: none;
  }
  .actions {
    --mc-button-size: 11px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .actions mc-button {
    height: 36px;
  }
  @media (pointer: coarse) {
    .actions mc-button {
      height: 44px;
    }
  }
  a:focus-visible {
    outline: 3px solid var(--mc-line-cost);
    outline-offset: 2px;
  }
  .detail {
    display: block;
    font-size: 13px;
    font-weight: 400;
    opacity: 0.75;
  }
  .badge {
    display: block;
    margin-top: 4px;
  }
  .mono {
    font-family: var(--mc-font-mono);
    font-size: 13px;
  }
  .alert {
    color: var(--mc-text-red);
    font-weight: 700;
  }
  mc-stamp {
    --stamp-size: 11px;
    --stamp-height: 24px;
  }

  @container (max-width: 640px) {
    table,
    tbody {
      display: block;
    }
    /* Still read out with each cell; only the eye loses the headings. */
    thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    tbody tr {
      position: relative;
      display: block;
      padding: 12px 0;
    }
    tbody tr + tr {
      border-top: 1px solid color-mix(in srgb, var(--mc-line-ink) 22%, transparent);
    }
    tbody tr + tr > * {
      border-top: 0;
    }
    tbody tr.ended {
      padding-right: 112px;
    }
    tbody th {
      display: block;
      padding: 0;
      font-size: 15px;
    }
    td {
      display: none;
      padding: 0;
    }
    td.line {
      display: inline;
    }
    td.line ~ td.line::before {
      content: ", ";
    }
    td.line .detail {
      display: inline;
      font-size: inherit;
      opacity: 1;
    }
    td.line .badge {
      display: inline-block;
      margin: 0 0 0 6px;
    }
    td.line .detail::before {
      content: ", ";
    }
    td.end {
      position: absolute;
      top: 12px;
      right: 0;
      display: block;
    }
    td.foot {
      position: relative;
      display: block;
      padding-top: 10px;
    }
    /* The whole card is the title's link. */
    tbody th a::after {
      content: "";
      position: absolute;
      inset: 0;
    }
    td a {
      position: relative;
    }
  }
`;
