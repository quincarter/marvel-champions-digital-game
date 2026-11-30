import { css } from "lit";

export const McDossierOverviewStyles = css`
  :host {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 320px;
    gap: 24px;
    align-items: start;
  }
  :host([phone]) {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
  .left,
  .right {
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
  }
  .right {
    gap: 16px;
  }
  .seats {
    display: flex;
    flex-wrap: wrap;
    gap: 24px 24px;
  }
  .seats > * {
    flex: 1 1 320px;
  }
  :host([phone]) .seats {
    flex-direction: column;
    gap: 16px;
  }
`;
