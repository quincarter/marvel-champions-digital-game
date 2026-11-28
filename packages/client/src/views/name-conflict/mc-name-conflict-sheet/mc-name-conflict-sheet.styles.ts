import { css } from "lit";

export const McNameConflictSheetStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .subtitle {
    margin: 0;
    font-size: 13px;
    line-height: 1.35;
    opacity: 0.8;
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-right: 4px;
  }
  .none {
    margin: 0;
    font-size: 14px;
    opacity: 0.75;
  }
  .foot {
    display: flex;
    gap: 8px;
  }
  .foot mc-hint-button {
    flex: 1 1 0;
    min-width: 0;
    height: 52px;
  }
`;
