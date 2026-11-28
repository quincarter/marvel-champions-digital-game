import { css } from "lit";

export const McPickerControlsStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .row {
    display: flex;
    gap: 6px;
  }
  .field {
    flex: 1 1 auto;
    min-width: 0;
    height: 52px;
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
  @media (max-width: 600px) {
    .toggle {
      flex-basis: 58px;
    }
  }
`;
