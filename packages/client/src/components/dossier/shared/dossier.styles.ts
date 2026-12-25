import { css } from "lit";
import { CampaignTextStyles } from "../../campaign/shared/campaign-text.styles.js";
import { EntranceStyles } from "../../campaign/shared/entrance.styles.js";

/**
 * The type every Dossier element shares, from the panel layer's design tokens: the small tracked capitals line, the body face,
 * the emphasis line and Bangers. A size that grows on desktop is a `--mc-small-*` custom property. The campaign
 * entrance comes with it: a list in `.mc-enter-rows` arrives in turn, and `--mc-enter-mark` is the `animation` of the
 * marks.
 */
export const DossierTextStyles = [
  CampaignTextStyles,
  EntranceStyles,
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
    mc-campaign-mark {
      justify-self: start;
      align-self: start;
      animation: var(--mc-enter-mark, none);
    }
    /* What the last issue changed, until it has been seen: its mark says so in words, this only finds it. */
    [data-fresh] {
      --fresh: var(--mc-fill-caution);
      background: color-mix(in srgb, var(--fresh) 14%, transparent);
      box-shadow: inset 5px 0 0 var(--fresh);
    }
    [data-fresh="help"] {
      --fresh: var(--mc-fill-heal);
    }
    [data-fresh="harm"] {
      --fresh: var(--mc-fill-red);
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
    box-shadow: inset 0 0 0 1px var(--mc-fill-ink);
    color: var(--mc-text-ink);
  }
  .badge[data-on] {
    box-shadow: none;
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
  }
`;
