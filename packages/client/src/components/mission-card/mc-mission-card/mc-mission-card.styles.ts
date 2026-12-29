import { css } from "lit";

/**
 * A page of the comic in the box the host gives: header, the scrolling story and points, and a footer outside the scroll.
 * Sized by container queries: a roomy column reads bigger, and a short wide box (a phone held sideways) stands the
 * buttons beside the page so the points keep the height.
 */
export const McMissionCardStyles = css`
  :host {
    display: block;
    position: relative;
    height: 100%;
    min-width: 0;
    overflow: hidden;
    container-type: size;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
    --title: 22px;
    --point: 14px;
    --words: 13px;
  }
  .frame {
    display: grid;
    grid-template-areas: "header" "body" "footer";
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr) auto;
    height: 100%;
  }
  h2,
  h3,
  p,
  ul {
    margin: 0;
    padding: 0;
  }
  header {
    grid-area: header;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 12px 6px;
    background: var(--mc-fill-paper);
    border-bottom: 3px solid var(--mc-line-ink);
  }
  .mission {
    font-size: var(--mc-small-10);
    font-weight: 800;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    color: var(--mc-text-red);
  }
  h2 {
    font-size: var(--title);
    letter-spacing: 2px;
    line-height: 1.05;
    overflow-wrap: break-word;
  }
  .scroller {
    grid-area: body;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 12px;
  }
  .scroller > * {
    flex: none;
  }
  .story {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    /* Room for the shadow and the bubble's tail. */
    padding: 6px 5px 0 0;
    --bubble-size: var(--point);
    --bubble-pad: 10px 12px;
    --bubble-tail-at: 28px;
  }
  mc-briefing-speech-bubble {
    max-width: 100%;
  }
  .caption {
    max-width: 100%;
    box-sizing: border-box;
    padding: 10px 14px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    border: 2px solid var(--mc-line-ink-on-hue);
    box-shadow: 5px 5px 0 var(--mc-fill-ink);
    font-size: var(--point);
    font-weight: 800;
    line-height: 1.4;
    overflow-wrap: break-word;
  }
  .note {
    max-width: 100%;
    box-sizing: border-box;
    padding: 8px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-size: var(--words);
    line-height: 1.4;
  }
  .citation {
    display: inline-block;
    font-size: var(--mc-small-9);
    font-weight: 800;
    letter-spacing: 0.6px;
    color: var(--mc-text-caution);
  }
  .points {
    display: flex;
    flex-direction: column;
    gap: 8px;
    list-style: none;
  }
  .points > li {
    min-width: 0;
    padding: 8px 10px;
    background: var(--mc-fill-paper);
    border: 2px solid var(--mc-line-ink);
    border-inline-start: 6px solid var(--mc-text-red);
    overflow-wrap: break-word;
  }
  h3 {
    font-size: var(--point);
    font-weight: 800;
    line-height: 1.3;
  }
  .points p {
    margin-top: 2px;
    font-size: var(--words);
    line-height: 1.45;
  }
  .page {
    font-size: var(--mc-small-9);
    font-weight: 800;
    letter-spacing: 0.6px;
    white-space: nowrap;
    opacity: 0.7;
  }
  .items {
    margin-top: 4px;
    padding-inline-start: 18px;
    font-size: var(--words);
    line-height: 1.4;
  }
  footer {
    grid-area: footer;
    display: flex;
    align-items: stretch;
    gap: 8px;
    padding: 8px 10px 10px;
    background: var(--mc-fill-paper);
    border-top: 3px solid var(--mc-line-ink);
  }
  footer > * {
    flex: 1 1 0;
    min-width: 0;
    --mc-button-size: 12px;
  }
  .close-wrap {
    position: relative;
    display: flex;
    flex-direction: column;
    flex-grow: 1.3;
    --mc-button-size: 15px;
  }
  mc-button {
    min-height: 44px;
  }
  .close-wrap mc-button {
    flex: 1;
  }

  @container (min-width: 440px) and (min-height: 420px) {
    header {
      padding: 14px 18px 10px;
    }
    .frame {
      --title: 30px;
      --point: 17px;
      --words: 15px;
    }
    .scroller {
      padding: 16px 18px;
      gap: 16px;
    }
    footer {
      padding: 10px 16px 12px;
    }
  }

  /* Little height: the rules come before the story, or a long line would push them all out of sight. */
  @container (max-height: 419px) {
    .story {
      order: 1;
    }
  }

  /* Short: the header is one line of small type. */
  @container (max-height: 260px) {
    header {
      flex-direction: row;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0 10px;
      padding: 4px 10px;
      border-bottom-width: 2px;
    }
    .frame {
      --title: 17px;
    }
    .scroller {
      padding: 8px 10px;
      gap: 8px;
    }
    footer {
      padding: 6px 8px;
      border-top-width: 2px;
    }
  }

  /* Short and wide (a phone held sideways): the buttons stand at the side, out of the points' height. */
  @container (min-width: 560px) and (max-height: 260px) {
    .frame {
      grid-template-areas: "header footer" "body footer";
      grid-template-columns: minmax(0, 1fr) 168px;
      grid-template-rows: auto minmax(0, 1fr);
    }
    footer {
      flex-direction: column;
      justify-content: flex-end;
      gap: 4px;
      padding: 2px 8px;
      border-top: 0;
      border-inline-start: 2px solid var(--mc-line-ink);
    }
    footer > * {
      flex: 0 0 auto;
    }
    .close-wrap {
      flex: 1 1 44px;
    }
  }

  /* The entrance (#1680's pieces): the header, the story's pop, then each point; the footer's controls never move. */
  @keyframes mc-mission-pop {
    0% {
      opacity: 0;
      transform: scale(0.6);
    }
    60% {
      opacity: 1;
      transform: scale(1.04);
    }
    100% {
      transform: none;
    }
  }
  :host([entering]) header {
    animation: mc-enter 240ms ease-out both;
  }
  :host([entering]) .story {
    --mc-bubble-pop: mc-bubble-pop 360ms 180ms ease-out both;
  }
  :host([entering]) .caption {
    animation: mc-mission-pop 360ms 180ms ease-out both;
    transform-origin: left top;
  }
  :host([entering]) .note {
    animation: mc-enter 240ms 300ms ease-out both;
  }
  :host([entering]) .points {
    --mc-enter-row: mc-enter 240ms ease-out both;
    --mc-enter-row-delay: 440ms;
    --mc-enter-step-ms: 80ms;
  }

  /* The designed sheet (\`look="sheet"\`): the heading over the issue, white rule cards under amber edges. */
  .cards {
    display: none;
  }
  :host([look="sheet"]) {
    background: none;
    outline: 0;
    --title: 24px;
    --point: 16px;
    --words: 13.5px;
  }
  :host([look="sheet"]) .frame {
    background: var(--mc-fill-paper);
    border-inline-start: 4px solid var(--mc-line-ink);
  }
  :host([look="sheet"]) header {
    flex-direction: column-reverse;
    gap: 4px;
    padding: 14px 16px 4px;
    border-bottom: 0;
    background: none;
  }
  :host([look="sheet"]) h2 {
    letter-spacing: 0.5px;
  }
  :host([look="sheet"]) .mission {
    font-size: var(--words);
    font-weight: 700;
    letter-spacing: 0;
    text-transform: none;
    color: inherit;
  }
  :host([look="sheet"]) .scroller {
    padding: 10px 16px 14px;
  }
  :host([look="sheet"]) .points {
    gap: 12px;
  }
  :host([look="sheet"]) .points > li {
    padding: 10px 14px 12px;
    background: var(--mc-fill-card);
    border-inline-start: 8px solid var(--mc-fill-caution);
  }
  :host([look="sheet"]) h3 {
    font-family: var(--mc-font-display);
    font-size: calc(var(--point) + 4px);
    font-weight: 400;
    letter-spacing: 0.5px;
    line-height: 1.1;
  }
  :host([look="sheet"]) .points p {
    font-weight: 600;
  }
  :host([look="sheet"]) footer {
    border-top: 0;
    background: none;
    padding: 8px 16px 14px;
    gap: 10px;
  }
  :host([look="sheet"]) .guide {
    flex: 0 1 auto;
  }
  :host([look="sheet"]) .close-wrap {
    flex: 1 1 0;
    --mc-button-size: 20px;
  }

  @container (min-width: 380px) and (min-height: 520px) {
    :host([look="sheet"]) .frame {
      --title: 32px;
      --point: 20px;
      --words: 15px;
    }
    :host([look="sheet"]) header {
      padding: 24px 24px 4px;
    }
    :host([look="sheet"]) .scroller {
      padding: 12px 24px 18px;
    }
    :host([look="sheet"]) footer {
      padding: 10px 24px 22px;
    }
    :host([look="sheet"]) .cards {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }
  }
  .card {
    position: relative;
    flex: 1 1 0;
    max-width: 150px;
    min-width: 0;
    aspect-ratio: 1.42 / 1;
    border-radius: 7px;
    overflow: hidden;
    box-shadow: 0 6px 16px color-mix(in srgb, var(--mc-fill-ink-on-hue) 40%, transparent);
  }
  .card mc-picture-tile {
    position: absolute;
    inset: 0;
  }

  /* The sheet slides in: from the side as a column, from below where it fills the width of a phone. */
  @keyframes mc-mission-slide-side {
    from {
      transform: translateX(100%);
    }
  }
  @keyframes mc-mission-slide-up {
    from {
      transform: translateY(100%);
    }
  }
  :host([look="sheet"][entering]) header {
    animation: none;
  }
  :host([look="sheet"][entering]) .frame {
    animation: mc-mission-slide-side 340ms cubic-bezier(0.2, 0.9, 0.3, 1) both;
  }
  /* The sheet from the foot of a narrow screen: rounded at the top. */
  :host([look="sheet"][edge="bottom"]) .frame {
    border-inline-start: 0;
    border-top: 3px solid var(--mc-line-ink);
    border-radius: 16px 16px 0 0;
  }
  :host([look="sheet"][edge="bottom"][entering]) .frame {
    animation-name: mc-mission-slide-up;
  }
`;
