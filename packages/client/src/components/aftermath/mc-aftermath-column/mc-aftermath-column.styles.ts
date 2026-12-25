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
  [data-aspect="aggression"] {
    --aspect: var(--mc-fill-aggression);
  }
  [data-aspect="justice"] {
    --aspect: var(--mc-fill-justice);
  }
  [data-aspect="leadership"] {
    --aspect: var(--mc-fill-leadership);
  }
  [data-aspect="protection"] {
    --aspect: var(--mc-fill-protection);
  }
  [data-aspect="pool"] {
    --aspect: var(--mc-fill-pool);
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
