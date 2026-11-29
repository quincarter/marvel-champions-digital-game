import { css } from "lit";
import { CampaignTextStyles } from "../../campaign/shared/campaign-text.styles.js";

/**
 * The type every Dossier element shares, from the panel layer's design tokens: the small tracked capitals line, the body face,
 * the emphasis line and Bangers. A size that grows on desktop is a `--mc-small-*` custom property.
 */
export const DossierTextStyles = [
  CampaignTextStyles,
  css`
    :host {
      display: block;
      min-width: 0;
      box-sizing: border-box;
      font-family: var(--mc-font-body);
      color: var(--mc-text-ink);
      --campaign-body-opacity: 0.65;
    }
    *,
    *::before,
    *::after {
      box-sizing: inherit;
    }
    .emph {
      font-weight: 800;
      font-size: var(--mc-small-12);
      line-height: 1.25;
    }
    .note {
      --campaign-body-opacity: 0.55;
    }
  `,
];

/** A bordered box of rows with a hairline between them, and a badge that says its state in words. */
export const DossierBoxStyles = css`
  .box {
    border: 2px solid var(--mc-line-ink);
  }
  .box > * + * {
    border-top: 1px solid color-mix(in srgb, var(--mc-line-ink) 15%, transparent);
  }
  .badge {
    flex: none;
    padding: 3px 8px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 0.8px;
    line-height: 1.2;
    text-transform: uppercase;
    white-space: nowrap;
    background: var(--mc-fill-spent);
    color: var(--mc-text-ink);
  }
  .badge[data-on] {
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
  }
`;
