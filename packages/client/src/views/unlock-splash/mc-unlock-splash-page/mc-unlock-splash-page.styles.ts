import { css } from "lit";

/**
 * The page: the yellow ground with its ink dot grid (as the Finale), the title across the top, a body that scrolls (the box beside the
 * shelves when it is wide, stacked above them when it is narrow) and a foot that does not.
 */
export const McUnlockSplashPageStyles = css`
  :host {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background-color: var(--mc-fill-caution);
    background-image: radial-gradient(color-mix(in srgb, var(--mc-fill-ink) 18%, transparent) 1px, transparent 1.5px);
    background-size: 10px 10px;
    background-position: 6px 6px;
    color: var(--mc-text-ink-on-hue);
  }
  .page {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 20px 28px 18px;
    gap: 14px;
  }
  .page[data-playing] {
    cursor: pointer;
  }
  .title {
    flex: none;
    margin: 0;
    padding-left: 8px;
    text-align: left;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 76px;
    line-height: 0.9;
    letter-spacing: 2px;
    color: var(--mc-fill-red);
    -webkit-text-stroke: 8px var(--mc-fill-ink);
    paint-order: stroke fill;
    text-shadow: 5px 5px 0 var(--mc-fill-ink);
    transform: rotate(-2deg) scale(0.2);
    opacity: 0;
    transition:
      transform 520ms cubic-bezier(0.2, 1.7, 0.4, 1),
      opacity 160ms;
  }
  .title[data-shown] {
    transform: rotate(-2deg);
    opacity: 1;
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(220px, 340px) minmax(0, 1fr);
    column-gap: 40px;
    align-items: start;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 10px 8px 14px;
  }
  .boxes {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 24px;
    position: sticky;
    top: 0;
    padding-top: 30px;
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: 30px;
    min-width: 0;
  }
  .rewards {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 16px 28px;
    padding-bottom: 6px;
  }
  .foot {
    flex: none;
    padding-top: 4px;
  }
  /* A tablet held upright or a narrow window: the box above the shelves. */
  @container mc-screen (((max-width: 820px) and (min-height: 521px)) or (max-width: 760px)) {
    .page {
      padding: 14px 14px 12px;
      gap: 8px;
    }
    /* The shell's theme button floats at the top centre: the title sits under it. */
    .title {
      padding: 26px 0 0;
      text-align: center;
      font-size: 46px;
      -webkit-text-stroke-width: 6px;
      text-shadow: 3px 3px 0 var(--mc-fill-ink);
    }
    .body {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 26px;
      padding: 6px 4px 12px;
    }
    .boxes {
      position: static;
      flex-direction: row;
      justify-content: center;
      align-items: flex-start;
      flex-wrap: wrap;
    }
    .boxes {
      padding-top: 0;
    }
    mc-unlock-box {
      --box-width: 150px;
    }
    mc-unlock-box[compact] {
      --box-width: 110px;
    }
  }
  @container mc-screen (min-width: 600px) and (max-width: 820px) and (min-height: 521px) {
    .page {
      padding: 18px 28px 18px;
    }
    .title {
      font-size: 64px;
    }
    mc-unlock-box {
      --box-width: 210px;
    }
    mc-unlock-box[compact] {
      --box-width: 150px;
    }
  }
  /* A tablet held sideways, or a small laptop: a narrower box column so the shelves keep their tiles small enough to fit. */
  @container mc-screen (min-width: 821px) and (max-width: 1180px) and (min-height: 521px) {
    .body {
      grid-template-columns: 240px minmax(0, 1fr);
      column-gap: 28px;
    }
    .title {
      font-size: 64px;
    }
    mc-unlock-box {
      --box-width: 230px;
    }
    mc-unlock-box[compact] {
      --box-width: 150px;
    }
  }
  /* A phone held sideways: the box beside the shelves again, everything a size smaller. */
  @container mc-screen (max-height: 520px) and (min-width: 761px) {
    .page {
      padding: 8px 18px 8px;
      gap: 6px;
    }
    .title {
      font-size: 34px;
      -webkit-text-stroke-width: 5px;
      text-shadow: 3px 3px 0 var(--mc-fill-ink);
    }
    .body {
      grid-template-columns: 200px minmax(0, 1fr);
      column-gap: 24px;
    }
    .content {
      gap: 20px;
    }
  }
  @container mc-screen (max-height: 520px) and (max-width: 760px) {
    .title {
      padding: 0;
      font-size: 36px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .title {
      transition: none;
    }
  }
`;
