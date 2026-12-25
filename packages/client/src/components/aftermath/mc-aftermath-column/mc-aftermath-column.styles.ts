import { css } from "lit";

export const McAftermathColumnStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .name {
    margin: 0;
    font-size: 22px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .name[data-aspect] {
    padding-top: 6px;
    border-top: 4px solid var(--aspect, transparent);
  }
  .heading {
    margin-bottom: 4px;
    font-size: var(--mc-small-11);
  }
  .rows {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding-top: 6px;
  }
  .waiting {
    opacity: 0.7;
    font-size: var(--mc-small-12);
  }
`;
