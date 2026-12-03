import { css } from "lit";
import { ScrollerStyles } from "@mc/ui";

export const McExtrasModsStyles = [
  ScrollerStyles,
  css`
    :host {
      display: block;
      min-height: 0;
    }
    .scroller {
      height: 100%;
      box-sizing: border-box;
      padding: 4px 16px 16px;
      background: var(--mc-fill-ink);
    }
    mc-settings-list {
      --settings-gap: 14px;
      --segments-width: 440px;
    }
    mc-empty-state {
      padding: 4px 0;
    }
  `,
];
