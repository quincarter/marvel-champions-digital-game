import { css } from "lit";

/** A dark boardroom in the campaign's blue, one lamp. The SVG slices to the stage, the chairs staying in the middle. */
export const McMomentBoardStyles = css`
  .frame {
    background: color-mix(in srgb, var(--mc-fill-cost) 16%, var(--mc-fill-void));
  }
  h3 {
    font-family: var(--mc-font-display);
    font-weight: 400;
    letter-spacing: 1px;
  }
  .stage {
    height: clamp(150px, 56cqw, 240px);
    border-block: 2px solid var(--mc-line-void);
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .cone {
    fill: var(--mc-fill-caution);
    opacity: calc(0.08 + var(--light, 1) * 0.34);
  }
  .bulb {
    fill: var(--mc-fill-caution);
    opacity: calc(0.35 + var(--light, 1) * 0.65);
  }
  .cord {
    stroke: var(--mc-line-paper);
    stroke-width: 2;
  }
  .shade {
    fill: var(--mc-fill-heal);
    stroke: var(--mc-line-paper);
    stroke-width: 2;
  }
  .back {
    fill: var(--mc-fill-spent);
    stroke: color-mix(in srgb, var(--mc-line-paper) 45%, transparent);
    stroke-width: 2;
  }
  .figure {
    fill: var(--mc-fill-void);
    stroke: var(--mc-line-caution);
    stroke-width: 1.5;
  }
  .collar {
    fill: none;
    stroke: color-mix(in srgb, var(--mc-line-paper) 70%, transparent);
    stroke-width: 1.5;
  }
  .away {
    fill: var(--mc-fill-red-deep);
    stroke: var(--mc-line-paper);
    stroke-width: 2;
  }
  .seam {
    fill: none;
    stroke: var(--mc-fill-void);
    stroke-width: 2;
  }
  .table {
    fill: var(--mc-fill-ink);
    stroke: var(--mc-line-paper);
    stroke-width: 3;
  }
  .file {
    fill: var(--mc-fill-red);
    stroke: var(--mc-line-paper);
    stroke-width: 1.5;
  }
  .members {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    margin: 0;
    padding: 0;
    list-style: none;
    text-align: center;
  }
  li {
    padding: 6px 4px 8px;
  }
  li + li {
    border-left: 1px solid color-mix(in srgb, var(--mc-line-paper) 25%, transparent);
  }
  li[data-turned] {
    background: var(--mc-fill-red-deep);
  }
  h3 {
    font-size: 16px;
    line-height: 1.1;
  }
  .secrets {
    padding-top: 2px;
    font-weight: 800;
    font-size: 14px;
    color: var(--mc-text-caution);
  }
  .change {
    font-size: 11px;
    opacity: 0.8;
  }
  .turned {
    font-size: 12px;
    font-weight: 800;
  }
  /* A phone held sideways: the heading and its sentence share a line, so the counts clear the action bar. */
  @container mc-screen (max-height: 500px) {
    .frame {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
    }
    .frame > * {
      width: 100%;
    }
    .frame > h2,
    .frame > .summary {
      width: auto;
    }
    .stage {
      height: 104px;
    }
  }

  /* The lamp warms up, the chairs arrive, the files land. */
  @keyframes mc-board-lamp {
    from {
      opacity: 0;
    }
  }
  @keyframes mc-board-chair {
    from {
      opacity: 0;
      transform: translateY(14px);
    }
  }
  @keyframes mc-board-file {
    from {
      opacity: 0;
      transform: translateY(-24px);
    }
  }
  :host([entering]) .cone,
  :host([entering]) .bulb {
    animation: mc-board-lamp 800ms ease-in;
  }
  :host([entering]) .chair {
    animation: mc-board-chair 320ms calc(650ms + var(--i, 0) * 180ms) ease-out both;
  }
  :host([entering]) .file {
    animation: mc-board-file 240ms calc(1300ms + var(--i, 0) * 90ms) ease-in both;
  }
  :host([entering]) {
    --mc-enter-row: mc-enter 220ms ease-out both;
    --mc-enter-row-delay: 750ms;
    --mc-enter-step-ms: 180ms;
  }
`;
