import { css } from "lit";

/**
 * The type roles every campaign screen shares (Briefing, Dossier, Market, Saga, Cover, Roster), from the panel layer's design
 * tokens: `.label` (the small tracked capitals line), `.body` and `.note` (running text), `.row-title` (a row's name), `.display`
 * (Bangers, capitals) and the semantic colours `.red`, `.cost` and `.heal`. A screen sets only what is its own, as custom
 * properties on a part or an ancestor, never by copying a role:
 *
 *   --campaign-label-size   (default --mc-small-9)    --campaign-body-size   (default --mc-small-11)
 *   --campaign-body-opacity (default 0.75)            --campaign-row-size    (default --mc-small-11)
 *   --campaign-display-spacing (default 1px)
 */
export const CampaignTextStyles = css`
  .label {
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--campaign-label-size, var(--mc-small-9));
    letter-spacing: 1.2px;
    line-height: 1.2;
    text-transform: uppercase;
  }
  .body {
    font-size: var(--campaign-body-size, var(--mc-small-11));
    line-height: 1.45;
    opacity: var(--campaign-body-opacity, 0.75);
  }
  .note {
    font-size: var(--campaign-body-size, var(--mc-small-11));
    line-height: 1.45;
    opacity: var(--campaign-body-opacity, 0.75);
  }
  .row-title {
    font-weight: 800;
    font-size: var(--campaign-row-size, var(--mc-small-11));
    line-height: 1.25;
  }
  .display {
    font-family: var(--mc-font-display);
    font-weight: 400;
    letter-spacing: var(--campaign-display-spacing, 1px);
    line-height: 0.95;
    text-transform: uppercase;
  }
  .red {
    color: var(--mc-text-red);
  }
  .cost {
    color: var(--mc-text-cost);
  }
  .heal {
    color: var(--mc-text-heal);
  }
`;
