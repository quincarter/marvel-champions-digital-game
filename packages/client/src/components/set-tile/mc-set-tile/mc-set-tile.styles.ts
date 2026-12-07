import { css } from "lit";
import { BaseStyles, BlockStyles, InkTextStyles, PressSurfaceStyles, ScrollerStyles } from "@mc/ui";
import { SetTypeStyles } from "../shared/set-type.styles.js";

export const McSetTileStyles = [
  BaseStyles,
  BlockStyles,
  InkTextStyles,
  PressSurfaceStyles,
  ScrollerStyles,
  SetTypeStyles,
  css`
    :host {
      display: block;
      position: relative;
      min-height: var(--tile-height, 66px);
    }
    mc-press-card,
    mc-check-row {
      height: 100%;
    }
    .copy {
      padding-left: var(--pic-room, 40px);
      min-height: 40px;
      padding-bottom: 14px;
    }
    .copy .name {
      --name-size: 15px;
    }
    .copy .label {
      margin-top: 4px;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    /* The picture is sized from --tile-height, not from the tile's own height: a tile that grows (a two-line count in
       a row beside a taller tile) would otherwise widen the picture over the name and count (issue #1299). */
    .pic {
      position: absolute;
      left: 6px;
      top: 5px;
      height: calc(var(--tile-height, 66px) - 10px);
      aspect-ratio: 5 / 7;
      pointer-events: none;
      z-index: 1;
    }
    .pic mc-picture-tile {
      display: block;
      width: 100%;
      height: 100%;
    }
    .over {
      left: 0;
      top: 0;
      bottom: 0;
      width: calc(var(--pic-room, 40px) + 4px);
    }
    .tab {
      position: absolute;
      z-index: 1;
      right: 4px;
      bottom: 4px;
      padding: 2px 4px;
    }
    :host([mode="phone"]) .pic {
      left: auto;
      right: 22px;
      top: 4px;
      height: calc(var(--tile-height, 66px) - 24px);
    }
    :host([mode="phone"]) .over {
      left: auto;
      right: 0;
      width: 76px;
      top: 0;
      bottom: 0;
    }
    :host([mode="phone"]) .tab {
      right: 8px;
      bottom: 3px;
      padding: 0;
    }
    /* A fan of two or three cards: each fitted in a square of the picture's height, overlapped by 46% from the left. */
    .pic.fan {
      --pic-h: calc(var(--tile-height, 66px) - 10px);
      aspect-ratio: auto;
      width: calc(var(--pic-h) * (1 + 0.46 * (var(--fan, 1) - 1)));
    }
    :host([mode="phone"]) .pic.fan {
      --pic-h: calc(var(--tile-height, 66px) - 24px);
    }
    .fan .card {
      position: absolute;
      top: 0;
      bottom: 0;
      left: calc(var(--pic-h) * 0.46 * var(--at, 0));
      width: var(--pic-h);
      display: grid;
      place-items: center;
    }
    .fan .card mc-picture-tile {
      height: 100%;
      width: auto;
      aspect-ratio: 5 / 7;
    }
    .fan .card.landscape mc-picture-tile {
      width: 100%;
      height: auto;
      aspect-ratio: 7 / 5;
    }
    .copy.fanned {
      padding-left: calc((var(--tile-height, 66px) - 10px) * (1 + 0.46 * (var(--fan, 1) - 1)) + 14px);
    }
    /* On a phone the picture sits at the row's end: the name and count stop short of it instead of running under it. */
    mc-check-row.pictured {
      --mc-check-row-end: 84px;
    }
    mc-check-row.fanned {
      --mc-check-row-end: calc((var(--tile-height, 66px) - 24px) * (1 + 0.46 * (var(--fan, 1) - 1)) + 34px);
    }
    /* An extra set: a caution-hue stripe of its own (above the card's opaque fill) and, wide, an EXTRA tag top right
       that the name and count keep clear of; on a phone the tag leads the meta line. */
    .extra-stripe {
      position: absolute;
      z-index: 2;
      left: 0;
      top: 0;
      bottom: 0;
      width: 5px;
      background: var(--mc-fill-caution);
      pointer-events: none;
    }
    .copy.extra {
      padding-right: 52px;
    }
    .extra-tag {
      position: absolute;
      z-index: 2;
      top: 4px;
      right: 4px;
      padding: 1px 5px;
      border-radius: 3px;
      background: var(--mc-fill-caution);
      color: var(--mc-text-ink-on-hue, #111);
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.14em;
      pointer-events: none;
    }
    .dimmed .pic {
      opacity: 0.6;
    }
  `,
];
