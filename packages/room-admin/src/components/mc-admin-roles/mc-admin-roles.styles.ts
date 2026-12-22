import { css } from "lit";

export const McAdminRolesStyles = css`
  :host {
    display: block;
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
    padding: 10px 12px 10px 0;
    overflow-wrap: break-word;
  }
  thead th {
    padding-block: 8px;
    border-bottom: 2px solid var(--mc-line-ink);
    font-size: 13px;
    font-weight: 800;
  }
  tbody th {
    font-weight: 700;
  }
  tbody tr + tr > * {
    border-top: 1px solid color-mix(in srgb, var(--mc-line-ink) 22%, transparent);
  }
`;
