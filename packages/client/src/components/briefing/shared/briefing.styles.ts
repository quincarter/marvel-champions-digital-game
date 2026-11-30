import { css } from "lit";
import { CampaignTextStyles } from "../../campaign/shared/campaign-text.styles.js";

/**
 * The type roles are the campaign-wide ones (`components/campaign/shared/campaign-text.styles.ts`): the Briefing adds none of its
 * own, only sets `--campaign-*` custom properties where a size or opacity differs.
 */
export const BriefingTextStyles = CampaignTextStyles;

/** A column of blocks a section is made of: a 4px gap, as the old paragraphs stacked. */
export const BriefingStackStyles = css`
  :host {
    display: block;
    min-width: 0;
  }
  .stack {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
`;

/** The look the Briefing own pressable parts share (the `McPress` subclasses): a block, pointer cursor on a focus stop, no text selection. */
export const BriefingPressStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    font-family: var(--mc-font-body);
    color: var(--mc-text-ink);
    -webkit-font-smoothing: antialiased;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  :host([data-stop]:not([data-stop=""])) {
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
`;
