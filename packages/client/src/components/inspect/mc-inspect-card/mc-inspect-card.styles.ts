import { css } from "lit";
import { ThemeStyles } from "@mc/ui";

export const McInspectCardStyles = [
  ThemeStyles,
  css`
    :host {
      display: block;
      min-height: 0;
      color: var(--mc-text-ink);
    }
    .card {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      background: var(--mc-fill-paper);
      border: 5px solid var(--mc-line-ink);
      box-shadow: 14px 14px 0 rgb(0 0 0 / 0.5);
    }
    .head {
      display: flex;
      flex: none;
      min-height: 68px;
      border-bottom: 4px solid var(--mc-line-ink);
    }
    .cost {
      display: flex;
      flex: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: 62px;
      background: var(--mc-fill-red);
      color: var(--mc-text-paper);
      font-family: var(--mc-font-display);
    }
    .value {
      font-size: 44px;
      line-height: 1;
    }
    .cost[data-per-player="true"] .value {
      font-size: 30px;
    }
    .caption {
      font-family: var(--mc-font-body);
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 0.1em;
      line-height: 1.1;
      text-align: center;
      text-transform: uppercase;
      white-space: pre-line;
    }
    .who {
      flex: 1 1 auto;
      min-width: 0;
      padding: 10px 14px 6px;
    }
    .name {
      margin: 0;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 36px;
      line-height: 1.05;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      overflow-wrap: anywhere;
    }
    .name span {
      display: block;
    }
    .type {
      margin: 2px 0 0;
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.7;
    }
    .art {
      position: relative;
      flex: 0 1 auto;
      aspect-ratio: 1 / var(--art-aspect, 1);
      min-height: 60px;
      margin: 5px;
      display: grid;
      place-items: center;
      background: var(--mc-fill-parchment);
      border-bottom: 4px solid var(--mc-line-ink);
      margin-bottom: 0;
    }
    .art mc-picture-tile {
      position: absolute;
      inset: 0;
    }
    .missing {
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.6;
    }
    .stats {
      flex: none;
      margin: 10px 14px 0;
      font-family: var(--mc-font-display);
      font-size: 18px;
      letter-spacing: 1px;
    }
    .text {
      flex: 1 1 auto;
      min-height: 0;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .rules {
      margin: 0;
      font-size: var(--card-body, 14px);
      line-height: 1.45;
      white-space: pre-line;
    }
    .printed h4 {
      margin: 0 0 2px;
      font-size: var(--mc-small-9, 9px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.6;
    }
    .printed p {
      margin: 0;
      font-size: 11px;
      line-height: 1.45;
      white-space: pre-line;
      opacity: 0.8;
    }
    .flavor {
      margin: 0;
      font-size: 11px;
      font-style: italic;
      line-height: 1.4;
      opacity: 0.65;
      white-space: pre-line;
    }
    .pips {
      display: flex;
      align-items: center;
      gap: 6px;
      min-height: 26px;
    }
    .pip {
      display: grid;
      place-items: center;
      width: 18px;
      height: 18px;
      /* An unknown type: neutral ink, never a resource's hue. */
      background: var(--mc-fill-ink);
      color: var(--mc-text-paper);
      outline: 1px solid var(--mc-line-ink);
      outline-offset: -1px;
      font-family: var(--mc-font-icons, var(--mc-font-display));
      font-size: 12px;
    }
    /* The printed resource colors; the glyph names the type too. Ink on the yellow, as the energy hue needs. */
    .pip[data-resource="mental"] {
      background: var(--mc-fill-resource-mental);
    }
    .pip[data-resource="physical"] {
      background: var(--mc-fill-resource-physical);
    }
    .pip[data-resource="energy"] {
      background: var(--mc-fill-resource-energy);
      color: var(--mc-text-ink-on-hue);
    }
    .pip[data-resource="wild"] {
      background: var(--mc-fill-resource-wild);
    }
    .pips-label {
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      opacity: 0.7;
    }
    .foot {
      display: flex;
      flex: none;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 14px;
      border-top: 4px solid var(--mc-line-ink);
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      opacity: 0.8;
    }
  `,
];
