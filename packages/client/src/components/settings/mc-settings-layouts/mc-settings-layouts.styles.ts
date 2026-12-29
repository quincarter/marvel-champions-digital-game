import { PageRowHostStyles } from "@mc/ui";
import { css } from "lit";

export const McSettingsLayoutsStyles = [
  css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    mc-layout-picker {
      margin-top: 5px;
      max-width: 600px;
    }
    mc-layout-options {
      max-width: 900px;
    }
  `,
  PageRowHostStyles,
];
