import { css } from "lit";

/** What a section that draws `searchLinkRow` rows styles: a search result's slotted words and its match marks. */
export const SearchLinkRowStyles = css`
  mc-link-row {
    min-width: 0;
  }
  mc-link-row .top {
    display: flex;
    align-items: baseline;
    gap: 12px;
  }
  mc-link-row .result-title {
    flex: 1;
    min-width: 0;
    font-size: var(--mc-small-12, 14px);
    font-weight: 700;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  mc-link-row .result-detail {
    display: block;
    margin-top: 3px;
    font-size: var(--mc-small-10, 10px);
    line-height: 1.3;
    opacity: 0.75;
  }
  mc-link-row .place {
    flex: none;
    max-width: 45%;
    font-size: var(--mc-small-10, 10px);
    opacity: 0.6;
    text-align: right;
  }
  mc-link-row mark {
    background: color-mix(in srgb, var(--mc-fill-caution) 45%, transparent);
    color: inherit;
    text-decoration: underline;
  }
`;
