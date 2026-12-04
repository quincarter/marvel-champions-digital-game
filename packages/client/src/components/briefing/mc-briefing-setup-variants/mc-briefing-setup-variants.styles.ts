import { css } from "lit";

export const McBriefingSetupVariantsStyles = css`
  :host {
    display: block;
    min-width: 0;
  }
  mc-section-heading {
    display: block;
    margin-bottom: 12px;
  }
  mc-briefing-option-tile {
    --name-size: 18px;
  }
  mc-briefing-option-tile + mc-briefing-option-tile {
    margin-top: 12px;
  }
`;
