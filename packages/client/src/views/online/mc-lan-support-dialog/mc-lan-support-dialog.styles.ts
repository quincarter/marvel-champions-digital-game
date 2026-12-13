import { css } from "lit";

export const McLanSupportDialogStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .intro,
  .note {
    margin: 0;
    font-size: 15px;
    line-height: 1.4;
    opacity: 0.9;
  }
  .note {
    font-size: 13px;
    opacity: 0.8;
  }
  table {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
    font-size: 13px;
    line-height: 1.25;
  }
  caption {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  th,
  td {
    padding: 6px 4px;
    border-bottom: 1px solid var(--mc-line-ink);
    text-align: center;
    overflow-wrap: break-word;
  }
  th[scope="col"] {
    font-weight: 700;
    vertical-align: bottom;
  }
  th:first-child {
    width: 38%;
    text-align: left;
  }
  th[scope="row"] {
    font-weight: 600;
  }
  td[data-value="yes"] {
    font-weight: 700;
  }
  td[data-value="no"] {
    opacity: 0.75;
  }
  td[data-value="untested"] {
    font-style: italic;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  mc-popup-button {
    position: relative;
    display: block;
    flex: 1 1 130px;
    height: var(--mc-target-height, 44px);
    --mc-button-size: 13px;
  }
`;
