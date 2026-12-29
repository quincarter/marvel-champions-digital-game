import { BaseStyles } from "@mc/ui";
import { css } from "lit";

export const McOwnPictureStyles = [
  BaseStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 10px;
      border: 3px solid var(--mc-line-ink);
      background: var(--mc-fill-card);
      color: var(--mc-text-ink);
      font-family: var(--mc-font-body);
    }
    .preview {
      position: relative;
      display: block;
      width: 100%;
      max-width: 500px;
      margin-inline: auto;
      aspect-ratio: 5 / 2;
      overflow: hidden;
      padding: 0;
      border: 0;
      border-radius: 12px;
      background: var(--mc-fill-spent);
      cursor: move;
      /* A finger's drag scrolls the page until a tap gives the picture the finger (move mode). */
      touch-action: manipulation;
      user-select: none;
      -webkit-tap-highlight-color: transparent;
    }
    .part {
      position: absolute;
      overflow: hidden;
      mask-image: linear-gradient(to right, transparent, black 38%, black 82%, transparent);
    }
    img {
      position: absolute;
      max-width: none;
      -webkit-user-drag: none;
    }
    .shade {
      position: absolute;
      inset: 0;
      background: var(--mc-fill-void);
    }
    .preview[aria-pressed="true"] {
      touch-action: none;
    }
    /* The arrows have the picture: said on it, where the focus ring round it hides any outline. */
    .arrows {
      position: absolute;
      left: 8px;
      bottom: 8px;
      padding: 4px 10px;
      border: 2px solid var(--mc-line-ink);
      background: var(--mc-fill-caution);
      color: var(--mc-text-ink-on-hue);
      font-size: 16px;
      font-weight: 800;
    }
    .marker {
      position: absolute;
      width: 22px;
      height: 22px;
      margin: -11px 0 0 -11px;
      border: 3px solid var(--mc-text-paper);
      border-radius: 50%;
      box-shadow:
        0 0 0 2px var(--mc-line-void),
        inset 0 0 0 2px var(--mc-line-void);
    }
    p {
      margin: 0;
      font-size: 13px;
      font-weight: 600;
      line-height: 1.35;
    }
    p:empty {
      display: none;
    }
    .failure {
      color: var(--mc-text-red);
      font-weight: 800;
    }
    mc-volume-slider {
      color: var(--mc-text-ink);
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .buttons mc-button {
      flex: 1 1 110px;
      height: 46px;
      --mc-button-size: 14px;
    }
  `,
];
