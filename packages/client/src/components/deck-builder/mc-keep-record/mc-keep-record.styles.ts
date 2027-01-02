import { css } from "lit";
import { BaseStyles } from "@mc/ui";

export const McKeepRecordStyles = [
  BaseStyles,
  css`
    :host {
      display: block;
      --mc-check-row-height: 44px;
    }
    /* The rail's ink ground: paper words (mc-check-row's onink drops its border, so it lines up with the name field). */
    :host([on-dark]) {
      --mc-check-row-end: 0;
    }
  `,
];
