import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";
import { OnDarkTextStyles } from "../shared/on-dark.styles.js";

export const McLegalityLinesStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  OnDarkTextStyles,
  css`
    p {
      margin: 0 0 12px;
      font-size: var(--mc-small-12, 12px);
      line-height: 1.4;
    }
    .verdict {
      color: var(--mc-text-red-deep);
    }
    .verdict.ok {
      color: var(--mc-text-heal);
    }
    /* A verdict on its way: the last words, dimmed, neither the legal nor the problem colour. */
    .verdict.neutral,
    :host([on-dark]) .verdict.neutral {
      color: inherit;
      opacity: 0.55;
    }
    /* A note, not a problem: italic and prefixed by its own words, never colour alone. */
    .warning {
      font-style: italic;
      opacity: 0.85;
    }
    .frozen {
      color: var(--mc-text-red-deep);
    }
    .dirty,
    .status {
      margin-bottom: 8px;
      opacity: 0.75;
    }
    /* On the ink panel the problems and the frozen reason read in paper, the legal count in green. */
    :host([on-dark]) .verdict:not(.ok),
    :host([on-dark]) .frozen {
      color: var(--mc-text-paper);
    }
    /* The rail spaces its own parts, and its list needs the room. */
    :host([on-dark]) p {
      margin-bottom: 6px;
    }
    :host([on-dark]) p:last-of-type {
      margin-bottom: 0;
    }
  `,
];
