import { css } from "lit";

/** A crystal on a violet-black ground; gold is won, dark is lost, an outline is not played. */
export const McMomentShardsStyles = css`
  :host {
    display: block;
    min-width: 0;
    font-family: var(--mc-font-body);
    color: var(--mc-text-paper);
  }
  section {
    margin: 0 5px 5px 0;
    border: 3px solid var(--mc-line-paper);
    background: color-mix(in srgb, var(--mc-fill-confused) 24%, var(--mc-fill-void));
    box-shadow: 5px 5px 0 var(--mc-line-void);
    overflow: hidden;
  }
  h2,
  p {
    margin: 0;
    overflow-wrap: anywhere;
  }
  h2 {
    padding: 8px 12px 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 26px;
    letter-spacing: 1px;
    color: var(--mc-text-caution);
  }
  .summary {
    padding: 0 12px 6px;
    font-weight: 800;
    font-size: 15px;
    line-height: 1.3;
  }
  .stage {
    display: flex;
    justify-content: center;
    height: 200px;
    background: radial-gradient(
      closest-side,
      color-mix(in srgb, var(--mc-fill-confused) 70%, transparent),
      transparent
    );
  }
  svg {
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .body {
    fill: var(--mc-fill-spent);
    stroke: color-mix(in srgb, var(--mc-line-paper) 60%, transparent);
    stroke-width: 1.5;
  }
  .shard[data-state="won"] .body {
    fill: var(--mc-fill-caution);
    stroke: var(--mc-line-paper);
  }
  .shard[data-state="unplayed"] .body {
    fill: none;
    stroke-dasharray: 5 4;
  }
  .shard[data-newest] .body {
    stroke: var(--mc-line-paper);
    stroke-width: 3;
  }
  .shard[data-newest][data-state="won"] {
    filter: drop-shadow(0 0 6px var(--mc-fill-caution));
  }
  .facet {
    fill: color-mix(in srgb, var(--mc-fill-paper) 45%, transparent);
  }
  .shard[data-state="lost"] .facet {
    fill: color-mix(in srgb, var(--mc-fill-confused) 35%, transparent);
  }
  .crack {
    fill: none;
    stroke: var(--mc-line-red);
    stroke-width: 2.5;
  }
  text {
    font-family: var(--mc-font-display);
    font-size: 22px;
    text-anchor: middle;
    fill: var(--mc-text-paper);
  }
  .shard[data-state="won"] text {
    fill: var(--mc-fill-void);
  }
  .missions {
    margin: 0;
    padding: 4px 12px 8px 34px;
    font-size: 13px;
    line-height: 1.4;
  }
  li {
    padding: 2px 0;
  }
  li::marker {
    font-family: var(--mc-font-display);
    font-size: 16px;
  }
  .name {
    font-weight: 800;
  }
  .state {
    display: inline-block;
    padding: 0 6px;
    border: 1px solid var(--mc-line-paper);
    font-size: 12px;
    font-weight: 800;
  }
  li[data-state="won"] .state {
    border-color: var(--mc-line-caution);
    background: var(--mc-fill-caution);
    color: var(--mc-fill-void);
  }
  li[data-state="lost"] .state {
    background: var(--mc-fill-red-deep);
  }
  li[data-newest] .name {
    color: var(--mc-text-caution);
  }
  .overseer {
    padding: 0 12px 6px;
    font-size: 13px;
    font-weight: 800;
  }
  .note {
    padding: 8px 12px 10px;
    border-top: 1px solid color-mix(in srgb, var(--mc-line-paper) 25%, transparent);
    font-size: 12px;
    line-height: 1.4;
  }
  @media (max-height: 500px) {
    .stage {
      height: 124px;
    }
  }

  /* The shards fly together, then this scenario's one flashes alight. */
  @keyframes mc-shard-gather {
    from {
      opacity: 0;
      transform: translate(var(--from), -18px);
    }
  }
  @keyframes mc-shard-light {
    0% {
      opacity: 0.15;
    }
    40% {
      opacity: 1;
    }
    60% {
      opacity: 0.4;
    }
  }
  :host([entering]) .shard {
    animation: mc-shard-gather 600ms calc(var(--i, 0) * 120ms) ease-out both;
  }
  :host([entering]) .shard[data-newest] {
    animation:
      mc-shard-gather 600ms calc(var(--i, 0) * 120ms) ease-out backwards,
      mc-shard-light 700ms 1200ms ease-in-out both;
  }
  :host([entering]) {
    --mc-enter-row: mc-enter 220ms ease-out both;
    --mc-enter-row-delay: 1100ms;
    --mc-enter-step-ms: 140ms;
  }
`;
