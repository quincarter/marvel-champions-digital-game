import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles, ScrollerStyles } from "../../shared/styles/index.js";

export const McLogLineStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  ScrollerStyles,
  css`
    :host {
      display: block;
      color: inherit;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .tag {
      flex: none;
      width: 40px;
      font-family: var(--mc-font-mono);
      font-size: var(--mc-small-9, 9px);
      opacity: 0.6;
    }
    .words {
      flex: 1;
      min-width: 0;
      font-size: var(--mc-small-10, 10px);
      line-height: 1.35;
      overflow-wrap: anywhere;
    }
    .undo {
      flex: none;
      font-size: 14px;
    }

    /* The log look with no Undo target: a flat line. */
    :host([look="log"]) .row {
      align-items: flex-start;
      padding: 3px 0;
    }
    /* An Undo target: outlined, marked at its right edge, and a full touch target tall. */
    :host([look="log"][data-stop]) {
      min-height: 44px;
    }
    :host([look="log"][data-stop]) .row {
      align-items: center;
      min-height: 44px;
      padding: 2px 10px 2px 8px;
      outline: 1px solid color-mix(in srgb, var(--mc-line-ink) 50%, transparent);
      outline-offset: -1px;
    }

    /* The history look: a ruled line, the tag in a column with the words hanging beside it. */
    :host([look="history"]) {
      margin-bottom: 4px;
      padding-left: 9px;
      border-left: 3px solid currentColor;
      font-size: 12px;
      line-height: 1.4;
    }
    :host([look="history"]) .row {
      display: grid;
      grid-template-columns: 42px minmax(0, 1fr);
      gap: 0;
      align-items: start;
    }
    :host([look="history"]) .tag {
      width: auto;
      padding-top: 2px;
      font-family: inherit;
      font-weight: 800;
      letter-spacing: 0.08em;
    }
    :host([look="history"]) .words {
      font-size: inherit;
      line-height: inherit;
      opacity: 0.85;
    }
  `,
];
