import { css } from "lit";

export const McRunPlateStyles = css`
  :host {
    display: block;
    height: 148px;
    color: #f4efe3;
    background: #14110e;
    border-top: 4px solid #07060f;
  }
  .plate {
    box-sizing: border-box;
    height: 100%;
    display: flex;
    align-items: center;
    gap: 24px;
    padding: 0 24px;
    border-left: 10px solid var(--glow);
  }
  .words {
    flex: 1 1 0;
    min-width: 0;
    max-height: 100%;
    overflow-y: auto;
    padding: 10px 0;
    box-sizing: border-box;
  }
  p,
  h2 {
    margin: 0;
  }
  .kicker {
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.4px;
    color: var(--glow);
  }
  .title {
    margin: 2px 0 4px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 27px;
    line-height: 1;
    letter-spacing: 0.4px;
  }
  .line {
    max-width: 70ch;
    font-size: 14px;
    line-height: 1.4;
  }
  .cards {
    flex: 0 1 auto;
    min-width: 0;
    display: flex;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
    overflow-x: auto;
  }
  .cards li {
    flex: none;
    width: 74px;
    text-align: center;
  }
  .cards mc-picture-tile {
    display: block;
    width: 74px;
    height: 103px;
  }
  .hero {
    display: block;
    margin-top: 2px;
    font-size: 11px;
    font-weight: 700;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .actions {
    flex: none;
    display: flex;
    gap: 10px;
  }
  .main {
    width: 220px;
    height: 62px;
    --mc-button-size: 18px;
  }
  .side {
    width: 150px;
    height: 54px;
    --mc-button-size: 16px;
  }
  @container (max-width: 860px) {
    .plate {
      gap: 14px;
      padding: 0 16px;
    }
    .main {
      width: 218px;
      --mc-button-size: 16px;
    }
    .side {
      width: 116px;
    }
  }
  :host([phone]) {
    height: 188px;
  }
  :host([phone]) .plate {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    padding: 0 14px 12px;
    border-left-width: 6px;
  }
  :host([phone]) .words {
    padding: 10px 0 0;
  }
  :host([phone]) .title {
    font-size: 22px;
  }
  :host([phone]) .line {
    font-size: 13px;
  }
  :host([phone]) .actions > * {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
    height: 50px;
  }
  :host([phone]) .cards li,
  :host([phone]) .cards mc-picture-tile {
    width: 50px;
  }
  :host([phone]) .cards mc-picture-tile {
    height: 70px;
  }
  /* A phone on its side has the width and not the height. */
  @container mc-screen (orientation: landscape) {
    :host([phone]) {
      height: 96px;
    }
    :host([phone]) .plate {
      flex-direction: row;
      align-items: center;
      padding: 0 14px;
    }
    :host([phone]) .words {
      padding: 6px 0;
    }
    :host([phone]) .actions > * {
      flex: none;
      width: 178px;
      --mc-button-size: 15px;
    }
    :host([phone]) .hero {
      display: none;
    }
  }
`;
