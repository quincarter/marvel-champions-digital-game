import { css } from "lit";

export const McExtrasTabsStyles = css`
  :host {
    display: block;
    min-width: 0;
    container-type: inline-size;
  }
  mc-tab-rail {
    display: flex;
    height: 44px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  /*
   * Nine tabs: under 1150px the cells would be under 120px, too tight for the full labels (and a portrait phone's
   * 4-letter ones would be about 38px each), so the rail takes two rows, five and four. A landscape phone (short,
   * about 860px wide) keeps one row: its short labels have about 90px each, and its height is the scarce thing.
   */
  @container (max-width: 1150px) {
    mc-tab-rail {
      height: auto;
      --mc-tab-height: 40px;
      --mc-tab-basis: 20%;
    }
  }
  @container mc-screen (max-height: 500px) {
    mc-tab-rail {
      height: 44px;
      --mc-tab-height: 0;
      --mc-tab-basis: 0;
    }
  }
  .hint {
    display: flex;
    justify-content: flex-end;
    padding-top: 4px;
    min-height: 22px;
  }
`;
