import { css } from "lit";

/** The "Balanced" tag on a card whose text a house rule changes, shared by the Inspect card and the phone sheet. */
export const InspectHouseRuleStyles = css`
  .house-rule {
    display: inline-block;
    align-self: flex-start;
    margin: var(--house-rule-gap, 0) 0 0;
    padding: 1px 7px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-size: var(--mc-small-10, 10px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
`;
