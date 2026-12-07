import { css } from "lit";

/**
 * An ink banner two grid rows tall: the cover blown up, blurred and shaded behind, the cover whole at the left in a paper
 * frame, then the words in paper on ink. A phone drops the summary and sets the name smaller.
 */
export const McPackFeatureStyles = css`
  :host {
    display: block;
    height: 100%;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    user-select: none;
  }
  :host([dim]) {
    opacity: 0.5;
    cursor: default;
  }
  :host([checked]) {
    outline: 4px solid var(--mc-fill-red);
    outline-offset: 0;
  }
  .banner {
    position: relative;
    display: flex;
    gap: 18px;
    width: 100%;
    height: 100%;
    padding: 14px 18px 14px 14px;
    background: var(--mc-fill-ink);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
    overflow: hidden;
    color: var(--mc-text-paper);
  }
  .backdrop {
    position: absolute;
    inset: -24px;
    filter: blur(12px) saturate(1.3);
    opacity: 0.8;
  }
  /* Darkest under the words, so they read whatever the art is. */
  .shade {
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, rgb(0 0 0 / 0.15) 0%, rgb(0 0 0 / 0.55) 35%, rgb(0 0 0 / 0.78) 100%);
  }
  .art {
    position: relative;
    flex: 0 0 auto;
    height: 100%;
    aspect-ratio: 5 / 7;
    outline: 3px solid var(--mc-line-paper);
    outline-offset: -3px;
    box-shadow: 0 6px 18px rgb(0 0 0 / 0.5);
  }
  .art mc-picture-tile {
    position: absolute;
    inset: 3px;
  }
  .text {
    position: relative;
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }
  .eyebrow {
    padding: 4px 8px;
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-10, 10px);
    letter-spacing: 1.4px;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .heading {
    margin-top: 10px;
    max-width: 100%;
    font-family: var(--mc-font-display);
    font-size: 34px;
    line-height: 1;
    text-transform: uppercase;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    text-shadow: 0 2px 0 rgb(0 0 0 / 0.6);
  }
  .meta {
    margin-top: 6px;
    max-width: 100%;
    font-family: var(--mc-font-body);
    font-size: var(--mc-small-11, 11px);
    opacity: 0.75;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .summary {
    margin-top: 8px;
    max-width: 62ch;
    font-family: var(--mc-font-body);
    font-size: 13px;
    line-height: 1.35;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    overflow: hidden;
  }
  .footline {
    margin-top: auto;
    align-self: stretch;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px 12px;
    min-width: 0;
  }
  .contents {
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1px;
    text-transform: uppercase;
    opacity: 0.85;
    white-space: nowrap;
  }
  .badge {
    padding: 7px 12px;
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    white-space: nowrap;
    outline: 2px solid var(--mc-line-paper);
    outline-offset: -2px;
  }
  .badge.solid {
    background: var(--mc-fill-red);
    outline: none;
  }
  /* A phone: a smaller cover at the top left, so the words keep most of the width. */
  :host([size="phone"]) .banner {
    gap: 12px;
    padding: 10px 12px 10px 10px;
  }
  :host([size="phone"]) .art {
    height: 150px;
    width: 107px;
    align-self: flex-start;
  }
  :host([size="phone"]) .eyebrow {
    white-space: normal;
    font-size: var(--mc-small-9, 9px);
  }
  :host([size="phone"]) .heading {
    margin-top: 8px;
    font-size: 22px;
    -webkit-line-clamp: 3;
  }
  :host([size="phone"]) .contents {
    white-space: normal;
  }
  :host([size="phone"]) .summary {
    display: none;
  }
`;
