import { css } from "lit";

/**
 * The table layouts' log panel (MC-digital-design, `table-layouts/prototypes/static/*-ask-log-*.html`): paper with a
 * docked left edge, a 32px title, 44px filters over a 3px rule, 21px round headings and ruled rows of a 44px picture,
 * words, a slanted number and an undo square. The `--table-log-*` properties hold the drawn values no token has.
 */
export const McTableLogStyles = css`
  :host {
    display: block;
    position: relative;
    height: 100%;
    box-sizing: border-box;
    padding: 12px 20px 0;
    background: var(--mc-fill-paper);
    border-left: 4px solid var(--mc-line-ink);
    box-shadow: -18px 0 40px color-mix(in srgb, var(--mc-fill-void) 67%, transparent);
    --table-log-rule: color-mix(in srgb, var(--mc-line-ink) 13%, var(--mc-fill-paper));
    --table-log-enter: 220ms;
    --table-log-pop: 160ms;
    /* Room round a row for its rings: a row the browser may skip clips what is drawn past its box. */
    --table-log-bleed: 6px;
  }
  :host([mode="phone"]) {
    padding: 12px 14px 0;
    border-left: 0;
    box-shadow: none;
  }
  :host {
    container-type: size;
  }
  .frame {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-width: 0;
  }
  header {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 10px;
  }
  h2,
  .heading {
    font-family: var(--mc-font-display);
    font-weight: 400;
    letter-spacing: 0.03em;
    overflow-wrap: anywhere;
  }
  h2 {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 32px;
    line-height: 1;
  }
  .close-wrap {
    position: relative;
    flex: none;
    width: 44px;
    height: 44px;
  }
  button {
    appearance: none;
    margin: 0;
    padding: 0;
    border-radius: 0;
    font-family: var(--mc-font-body);
    cursor: pointer;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;
  }
  .close {
    width: 44px;
    height: 44px;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-ink);
    color: var(--mc-text-card);
    font-size: 22px;
    line-height: 1;
  }
  mc-button.action {
    flex: none;
    height: 44px;
    margin-bottom: 10px;
  }
  .filters {
    flex: none;
    display: flex;
    gap: 7px;
    padding-bottom: 10px;
    border-bottom: 3px solid var(--mc-line-ink);
  }
  .filter {
    flex: 1 1 0;
    min-width: 0;
    height: 44px;
    border: 2px solid var(--mc-line-ink);
    background: transparent;
    color: var(--mc-text-ink);
    font-size: 13.5px;
    font-weight: 800;
  }
  .filter span {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: 0 2px;
  }
  /* Ink with paper words in light, and the other way about in dark, where an ink fill would sink into the panel. */
  .filter[aria-pressed="true"] {
    background: var(--mc-line-ink);
    color: var(--mc-fill-paper);
  }
  .scroller {
    position: relative;
    flex: 1;
    min-height: 0;
    margin: 0 calc(-1 * var(--table-log-bleed));
    padding: 0 var(--table-log-bleed) 8px;
  }
  .heading {
    margin: 0;
    padding: 15px 0 5px;
    font-size: 21px;
    line-height: 1;
  }
  .row {
    position: relative;
    margin: 0 calc(-1 * var(--table-log-bleed));
    padding: 7px var(--table-log-bleed) 8px;
    content-visibility: auto;
    contain-intrinsic-block-size: auto 60px;
  }
  .row::after {
    content: "";
    position: absolute;
    left: var(--table-log-bleed);
    right: var(--table-log-bleed);
    bottom: 0;
    height: 1px;
    background: var(--table-log-rule);
  }
  .line {
    display: flex;
    align-items: center;
    gap: 11px;
    min-height: 44px;
  }
  .pic {
    display: block;
    flex: none;
    width: 44px;
    height: 44px;
    overflow: hidden;
    border: 0;
    border-radius: 5px;
    background: var(--mc-fill-parchment);
    box-shadow: 0 0 0 2px var(--mc-line-ink);
  }
  .pic mc-card-art,
  .pic mc-picture-tile {
    display: block;
    width: 100%;
    height: 100%;
  }
  .body {
    flex: 1;
    min-width: 0;
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .lead {
    font-weight: 800;
  }
  /* Plain words until pointed at: the picture beside them says there is a card to open. */
  .card {
    text-underline-offset: 3px;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;
    user-select: none;
  }
  .card:hover,
  .card:focus-visible,
  .card[data-cued] {
    color: var(--mc-text-link);
    text-decoration: underline 1.5px;
  }
  /* On the words' own line: "Rhino is STUNNED". */
  .tag {
    display: inline-block;
    margin-left: 6px;
    padding: 0 5px;
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    letter-spacing: 1.2px;
    line-height: 18px;
    text-transform: uppercase;
    color: var(--mc-text-ink-on-hue);
    background: var(--mc-fill-stunned);
  }
  .tag[data-status="confused"] {
    color: var(--mc-text-card);
    background: var(--mc-fill-confused);
  }
  .tag[data-status="tough"] {
    background: var(--mc-fill-tough);
  }
  /* Weakened: black, white border and letters. Empowered: white, pale inside, black lines (#1827). */
  .tag[data-status="weakened"] {
    color: #fff;
    background: var(--mc-fill-weakened);
    box-shadow: inset 0 0 0 1.5px #fff;
    outline: 1px solid var(--mc-fill-weakened);
  }
  .tag[data-status="empowered"] {
    color: var(--mc-text-ink-on-hue);
    background: var(--mc-fill-empowered);
    box-shadow: inset 0 0 0 1.5px var(--mc-fill-weakened);
    outline: 1px solid #fff;
  }
  .tag[data-spent] {
    color: var(--mc-text-ink);
    background: transparent;
    box-shadow: none;
    outline: none;
    text-decoration: line-through;
  }
  .amount {
    flex: none;
    padding: 3px 7px;
    border: 2px solid var(--mc-line-ink);
    font-family: var(--mc-font-display);
    font-size: 19px;
    letter-spacing: 0.03em;
    line-height: 1;
    white-space: nowrap;
    transform: skewX(-8deg);
    color: var(--mc-text-card);
    background: var(--mc-fill-red);
  }
  .amount[data-kind="heal"] {
    background: var(--mc-fill-heal);
  }
  .amount[data-kind="threatUp"] {
    color: var(--mc-text-ink-on-hue);
    background: var(--mc-fill-caution);
  }
  .amount[data-kind="threatDown"] {
    background: var(--mc-fill-cost);
  }
  .undo {
    flex: none;
    width: 44px;
    height: 44px;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-card);
    color: var(--mc-text-ink);
    display: grid;
    place-items: center;
  }
  .undo svg {
    width: 20px;
    height: 20px;
  }
  .sum {
    margin: 8px 0 6px 55px;
    padding: 9px 12px;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-card);
    font-size: 14px;
    font-weight: 600;
    line-height: 1.65;
    overflow-wrap: anywhere;
    transform-origin: top;
  }
  .sum-row {
    display: flex;
    justify-content: space-between;
    gap: 12px;
  }
  .label {
    min-width: 0;
  }
  .sum-row b {
    flex: none;
    font-weight: 800;
  }
  .total {
    margin-top: 4px;
    padding-top: 3px;
    border-top: 2px solid var(--mc-line-ink);
    font-weight: 800;
  }
  .empty {
    margin: 0;
    padding: 15px 0;
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.3;
  }
  .newer {
    flex: none;
    min-height: 34px;
    margin: 4px 0;
    border: 0;
    background: var(--mc-fill-ink);
    color: var(--mc-text-card);
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 1.2px;
    text-transform: uppercase;
  }
  /* A phone on its side: the title, the buttons and the filters share one line, and the rows have the rest. */
  @container (max-height: 420px) {
    .frame {
      display: grid;
      grid-template: auto minmax(0, 1fr) / auto auto minmax(0, 1fr) auto;
      column-gap: 10px;
    }
    header {
      display: contents;
    }
    h2 {
      grid-area: 1 / 1;
      align-self: center;
      margin-bottom: 8px;
      font-size: 26px;
    }
    mc-button.action {
      grid-area: 1 / 2;
      margin-bottom: 8px;
    }
    .filters {
      grid-area: 1 / 3;
      padding-bottom: 8px;
      border-bottom: 0;
    }
    .close-wrap {
      grid-area: 1 / 4;
    }
    .scroller {
      grid-area: 2 / 1 / auto / -1;
      border-top: 3px solid var(--mc-line-ink);
    }
    .newer {
      grid-column: 1 / -1;
    }
  }
  /* The keyboard's focus and the controller's mark. */
  button:focus-visible:not([data-route-ring]),
  .card:focus-visible,
  [data-cued] {
    outline: 3px solid var(--mc-text-link);
    outline-offset: 2px;
  }
  .pic:focus-visible,
  .pic[data-cued] {
    outline-offset: 3px;
  }

  /* Motion: transform and opacity only, so the list's layout is the same from the first frame. */
  .row.enter {
    content-visibility: visible;
    animation: table-log-row var(--table-log-enter) ease-out var(--table-log-delay, 0ms) backwards;
  }
  .row.enter .amount {
    animation: table-log-pop var(--table-log-pop) ease-out
      calc(var(--table-log-delay, 0ms) + var(--table-log-enter) - 40ms) backwards;
  }
  .row.enter .sum {
    animation: table-log-open var(--table-log-enter) ease-out var(--table-log-delay, 0ms) backwards;
  }
  .amount.pop {
    animation: table-log-pop var(--table-log-pop) ease-out;
  }
  .list.push {
    animation: table-log-push var(--table-log-enter) ease-out;
  }
  .list.swap {
    animation: table-log-fade var(--mc-motion-fast, 120ms) ease-out;
  }
  @keyframes table-log-row {
    from {
      opacity: 0;
      transform: translateX(32px);
    }
  }
  @keyframes table-log-pop {
    from {
      opacity: 0;
      transform: skewX(-8deg) scale(0.6);
    }
    65% {
      opacity: 1;
      transform: skewX(-8deg) scale(1.15);
    }
  }
  @keyframes table-log-open {
    from {
      opacity: 0;
      transform: scaleY(0.6);
    }
  }
  @keyframes table-log-push {
    from {
      transform: translateY(var(--table-log-push));
    }
  }
  @keyframes table-log-fade {
    from {
      opacity: 0;
    }
  }
  :host([still]) * {
    animation: none !important;
  }
  @media (prefers-reduced-motion: reduce) {
    * {
      animation: none !important;
    }
  }
`;
