import { css } from "lit";

/** A crystal on a violet-black ground; gold is won, dark is lost, an outline is not played. */
export const McMomentShardsStyles = css`
  .frame {
    background: color-mix(in srgb, var(--mc-fill-confused) 24%, var(--mc-fill-void));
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
  .slab {
    fill: var(--mc-fill-spent);
    stroke: color-mix(in srgb, var(--mc-line-paper) 60%, transparent);
    stroke-width: 1.5;
  }
  .shard[data-state="won"] .slab {
    fill: var(--mc-fill-caution);
    stroke: var(--mc-line-paper);
  }
  .shard[data-state="unplayed"] .slab {
    fill: none;
    stroke-dasharray: 5 4;
  }
  .shard[data-newest] .slab {
    stroke: var(--mc-line-paper);
    stroke-width: 3;
  }
  .shard[data-newest][data-state="won"] {
    filter: drop-shadow(0 0 6px var(--mc-fill-caution));
  }
  .facet {
    fill: color-mix(in srgb, var(--mc-line-paper) 45%, transparent);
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
  /* Wide: a large crystal on the left, its shards named at the right. */
  @container (min-width: 480px) {
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      align-items: center;
    }
    .stage {
      height: 290px;
    }
    .words {
      padding-top: 6px;
    }
  }
  @container mc-screen (max-height: 500px) {
    .stage {
      height: 150px;
    }
  }

  /* The Overseer lines follow the missions, not ahead of them. */
  :host([entering]) .words > p {
    animation: mc-enter 240ms 1700ms ease-out both;
  }
  /* The shards fly together, then this scenario's one comes alight. */
  @keyframes mc-shard-gather {
    from {
      opacity: 0;
      transform: translate(var(--from), -18px);
    }
  }
  @keyframes mc-shard-light {
    from {
      fill: var(--mc-fill-spent);
    }
  }
  @keyframes mc-shard-glint {
    from {
      opacity: 0;
    }
  }
  :host([entering]) .shard {
    animation: mc-shard-gather 600ms calc(var(--i, 0) * 120ms) ease-out both;
  }
  :host([entering]) .shard[data-newest] .slab {
    animation: mc-shard-light 600ms 1200ms ease-in both;
  }
  :host([entering]) .shard[data-newest] .facet,
  :host([entering]) .shard[data-newest] .crack {
    animation: mc-shard-glint 500ms 1500ms ease-out both;
  }
  :host([entering]) {
    --mc-enter-row: mc-enter 220ms ease-out both;
    --mc-enter-row-delay: 1100ms;
    --mc-enter-step-ms: 140ms;
  }
`;
