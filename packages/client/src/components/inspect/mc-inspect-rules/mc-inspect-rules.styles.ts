import { css } from "lit";
import { ThemeStyles } from "@mc/ui";

export const McInspectRulesStyles = [
  ThemeStyles,
  css`
    :host {
      display: block;
      min-height: 0;
      color: var(--mc-text-paper);
    }
    .panel {
      display: flex;
      flex-direction: column;
      gap: 14px;
      height: 100%;
      min-height: 0;
      padding: 18px 20px 20px;
      background: var(--mc-fill-ink);
      border: 5px solid var(--mc-line-paper);
      box-shadow: 14px 14px 0 rgb(0 0 0 / 0.5);
    }
    :host([compact]) .panel {
      padding: 22px;
    }
    .head {
      display: flex;
      flex: none;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .title {
      margin: 0;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 26px;
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    .close-wrap {
      position: relative;
      flex: none;
      min-width: 72px;
      height: 44px;
      --mc-button-size: 12px;
    }
    .back {
      position: relative;
      flex: 1 1 auto;
      min-width: 0;
      height: 44px;
      --mc-button-size: 12px;
    }
    .back mc-button {
      width: 100%;
      height: 100%;
    }
    .close {
      width: 100%;
      height: 100%;
      padding: 0 6px;
    }
    .body {
      flex: 1 1 auto;
      min-height: 0;
      /* A scroller sets its own panning: up and down only, so a sideways finger reaches the page's swipe (#1498). */
      /* Older WebKit drops a pan-y pinch-zoom it cannot read; pan-y alone still leaves the sideways move to the swipe. */
      touch-action: pan-y;
      touch-action: pan-y pinch-zoom;
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-right: 6px;
      --mc-scrollbar-width: 6px;
    }
    .side {
      position: relative;
      flex: none;
      height: 44px;
      --mc-button-size: 12px;
    }
    .side mc-button {
      width: 100%;
      height: 100%;
    }
    .foot {
      flex: none;
    }
  `,
];
