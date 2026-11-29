import { css } from "lit";

/**
 * The type every Dossier element shares, from the panel layer's design tokens: the small tracked capitals line, the body face,
 * the emphasis line and Bangers. A size that grows on desktop is a `--mc-small-*` custom property.
 */
export const DossierTextStyles = css`
  :host {
    display: block;
    min-width: 0;
    box-sizing: border-box;
    font-family: var(--mc-font-body);
    color: var(--mc-text-ink);
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  .display {
    font-family: var(--mc-font-display);
    font-weight: 400;
    letter-spacing: 1px;
    line-height: 0.95;
    text-transform: uppercase;
  }
  .label {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    line-height: 1.2;
    text-transform: uppercase;
  }
  .emph {
    font-weight: 800;
    font-size: var(--mc-small-12);
    line-height: 1.25;
  }
  .body {
    font-size: var(--mc-small-11);
    line-height: 1.4;
    opacity: 0.65;
  }
  .note {
    font-size: var(--mc-small-11);
    line-height: 1.4;
    opacity: 0.55;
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
