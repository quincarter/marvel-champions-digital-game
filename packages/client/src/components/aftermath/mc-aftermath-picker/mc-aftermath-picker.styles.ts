import { css } from "lit";

export const McAftermathPickerStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .seats {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0 0 8px;
    padding: 0;
    list-style: none;
  }
  .status {
    opacity: 0.5;
  }
  .status[data-tone="current"] {
    opacity: 1;
  }
  .status[data-tone="confirmed"] {
    opacity: 0.85;
  }
  .search {
    width: min(340px, 100%);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 118px), 1fr));
    gap: 10px;
    margin-top: 6px;
  }
  .none {
    opacity: 0.7;
    margin: 0;
  }
`;
