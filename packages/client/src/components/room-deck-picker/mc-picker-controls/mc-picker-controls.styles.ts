import { css } from "lit";

export const McPickerControlsStyles = css`
  :host {
    display: block;
  }
  mc-search-bar {
    --search-bar-height: 52px;
  }
  .row {
    display: flex;
    gap: 6px;
  }
  mc-chip {
    --chip-size: 13px;
    --chip-pad: 6px;
    flex: 1 1 0;
  }
  .toggle {
    flex: 0 0 70px;
  }
  .go {
    flex: 0 0 104px;
  }
  .makers mc-chip {
    min-height: 44px;
  }
  @container mc-screen (max-width: 600px) {
    .toggle {
      flex-basis: 58px;
    }
  }
`;
