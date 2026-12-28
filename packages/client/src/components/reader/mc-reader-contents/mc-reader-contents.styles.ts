import { css } from "lit";

export const McReaderContentsStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  mc-search-hits {
    flex: 1 1 0;
    min-height: 0;
  }
  .note {
    margin: 0;
    padding: 4px 10px;
    font-size: var(--mc-small-13, 13px);
    color: var(--mc-text-ink);
  }
`;
