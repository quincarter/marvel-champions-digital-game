import { css } from "lit";

/**
 * The one frame and each variant over it. Every variant but `count` is a framed box laid out by its parent grid:
 * parchment (ink with `dark`, and always for `record`), a 2px ink border, a column of words. `count` is a boxed count
 * in a flex row of equal cells.
 */
export const McStatTileStyles = css`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    padding: 16px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
    outline: none;
  }
  :host([dark]) {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  @container stats (max-width: 520px) {
    :host {
      padding: 10px;
    }
  }

  /* count: one boxed count, sized by its parent (a flex row of equal cells). */
  :host([variant="count"]) {
    flex-direction: row;
    flex: 1;
    height: 44px;
    align-items: center;
    justify-content: center;
    gap: 0;
    padding: 0;
    background: var(--mc-fill-card);
    border: 0;
    box-shadow: inset 0 0 0 3px var(--mc-line-ink);
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    white-space: nowrap;
    overflow: hidden;
  }

  /* small */
  .value {
    font-size: var(--stat-value-size, 24px);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :host([variant="small"]) .body {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: var(--stat-detail-wrap, nowrap);
  }

  /* figures */
  dl {
    margin: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 6px 12px;
    font-weight: 800;
    font-size: 15px;
  }
  dt {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  dd {
    margin: 0;
    text-align: right;
  }

  /* split */
  mc-segment-bar {
    margin: 4px 0;
  }

  /* record: the ink headline. */
  :host([variant="record"]) {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    justify-content: space-between;
  }
  .top {
    display: flex;
    justify-content: space-between;
    gap: 8px;
  }
  .record {
    font-size: clamp(40px, 5.2cqw, 58px);
    letter-spacing: 1px;
    white-space: nowrap;
  }
  mc-progress-bar {
    --mc-progress-height: 12px;
    --mc-progress-border: 2px;
    --mc-progress-inset: 1px;
    --mc-progress-line: var(--mc-text-paper);
  }

  /* portrait */
  :host([variant="portrait"]) {
    padding: 0;
    gap: 0;
    overflow: hidden;
  }
  mc-picture-tile {
    display: block;
    flex: none;
    min-height: 0;
  }
  .words {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    padding: 8px 16px 14px;
  }
  .name {
    font-size: 24px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .line {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* A picture over the words: the picture takes the tile's height less the words. */
  :host([layout="stack"]) mc-picture-tile {
    flex: 1 1 0;
    min-height: 80px;
  }
  /* The hero: a banner in the ink headline tile, the picture at the left, the caption in the caution yellow. */
  :host([variant="portrait"][layout="hero"]) {
    flex-direction: row;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  :host([layout="hero"]) mc-picture-tile {
    flex: 0 0 38%;
  }
  :host([layout="hero"]) .words {
    flex: 1;
    justify-content: center;
    padding: 12px 16px;
  }
  :host([layout="hero"]) .name {
    font-size: 32px;
  }
  :host([layout="hero"]) .caption {
    color: var(--mc-fill-caution);
  }
  :host([layout="hero"]) .extra {
    white-space: normal;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  /* On the wide Overview the hero stands tall: the art fills the tile and the words sit over an ink shade at its foot. */
  @container stats (min-width: 960px) {
    :host([variant="portrait"][layout="hero"]) {
      flex-direction: column;
      min-height: 320px;
    }
    :host([layout="hero"]) mc-picture-tile {
      position: absolute;
      inset: 2px;
    }
    :host([layout="hero"]) .words {
      position: relative;
      flex: none;
      margin-top: auto;
      justify-content: flex-start;
      padding: 70px 18px 18px;
      background: linear-gradient(to bottom, transparent, color-mix(in srgb, var(--mc-fill-ink) 92%, transparent) 70%);
    }
    :host([layout="hero"]) .name {
      font-size: 40px;
    }
  }

  @container stats (max-width: 520px) {
    .value,
    .name,
    :host([layout="hero"]) .name {
      font-size: 20px;
    }
    dl {
      font-size: 13px;
      gap: 4px 8px;
    }
  }
`;
