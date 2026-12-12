import { css } from "lit";

export const McBriefingSchemeStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    container-type: inline-size;
  }
  mc-section-heading {
    margin-bottom: 4px;
  }
  .chosen-body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 12px 10px 16px;
  }
  .heading {
    font-size: 22px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cards {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 8px;
  }
  /* A cell too narrow for a side scheme lying on its side (91px) takes another line, so no picture covers the next. */
  mc-briefing-pick-card {
    flex: 1 1 88px;
  }
  .fixed-body {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px 12px;
  }
  .sets {
    font-size: 14px;
    overflow-wrap: anywhere;
  }
`;
