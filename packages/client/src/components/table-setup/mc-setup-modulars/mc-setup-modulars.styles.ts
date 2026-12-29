import { css } from "lit";
import { BaseStyles, BlockStyles, InkTextStyles, PressSurfaceStyles, ScrollerStyles } from "@mc/ui";
import { SetTypeStyles } from "../../set-tile/shared/set-type.styles.js";

export const McSetupModularsStyles = [
  BaseStyles,
  BlockStyles,
  InkTextStyles,
  PressSurfaceStyles,
  ScrollerStyles,
  SetTypeStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    mc-section-heading mc-chip {
      flex: none;
      width: 90px;
      --chip-height: 30px;
      --chip-size: 13px;
    }
    .combos,
    .randoms {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .combos mc-chip,
    .randoms mc-chip {
      flex: none;
      min-width: 150px;
      --chip-height: 32px;
      --chip-size: 13px;
      --chip-pad: 12px;
    }
    .notice {
      margin: 0;
      font-size: 14px;
      line-height: 1.4;
      font-weight: 600;
    }
    :host([onink]) .notice {
      color: var(--mc-text-paper);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(var(--tile-min, 280px), 1fr));
      gap: 8px;
    }
    .grid > .group-label {
      grid-column: 1 / -1;
      margin-top: 6px;
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .required {
      position: relative;
      background: var(--mc-fill-ink);
      color: var(--mc-text-paper);
      padding: 8px 10px;
      min-height: 58px;
    }
    /* Room under the label for the chip, which a narrow tile would otherwise draw over it. */
    .required.tabbed {
      padding-bottom: 24px;
    }
    /* "CARDS ▸" at the foot of the villain's set, where a set tile has its own. */
    .required .tab {
      position: absolute;
      right: 4px;
      bottom: 4px;
      padding: 2px 4px;
    }
    .required .tab {
      --chip-color: var(--mc-text-paper);
    }
    /* A phone: the chip on its own line under the villain's locked row, at its right. */
    .required-cards {
      display: flex;
      justify-content: flex-end;
    }
    /* Wide: at the left, under the tiles it is about, not across an ultrawide's empty row. */
    .grid > .required-cards {
      grid-column: 1 / -1;
      justify-content: flex-start;
    }
    .required-cards .tab {
      padding: 6px 8px;
    }
    .required .name {
      --name-size: 15px;
    }
    .required .label {
      margin-top: 4px;
    }
    .info {
      background: var(--mc-fill-card);
      border: 1.5px solid color-mix(in srgb, var(--mc-line-ink) 70%, transparent);
      padding: 8px 10px;
      min-height: 58px;
    }
    .info .name {
      --name-size: 15px;
    }
    .info .label {
      margin-top: 4px;
    }
    .group-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      min-height: 44px;
      padding: 0 4px;
    }
    .group-row .label {
      opacity: 1;
      font-size: var(--mc-small-11, 11px);
    }
    mc-set-tile {
      --tile-height: 66px;
    }
    :host([mode="phone"]) mc-set-tile {
      --tile-height: 64px;
    }
    .hood {
      margin-top: 8px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .hood-tile .name {
      --name-size: 15px;
    }
    .hood-tile .label {
      margin-top: 4px;
    }
  `,
];
