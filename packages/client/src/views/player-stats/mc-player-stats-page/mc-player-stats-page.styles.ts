import { css } from "lit";

export const McPlayerStatsPageStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    container: stats / inline-size;
    /* The backdrop is drawn on the canvas under the panel: the body is left clear, the tiles and rows are opaque. */
    background: transparent;
  }
  mc-top-bar {
    flex: none;
  }
  /* The count of games gives way to the You / Everyone switch where it would crowd it. */
  .played {
    flex: none;
    font-weight: 800;
    font-size: var(--mc-small-10, 10px);
    letter-spacing: 0.12em;
    text-transform: uppercase;
    opacity: 0.6;
    white-space: nowrap;
  }
  @container (max-width: 1000px) {
    .played {
      display: none;
    }
  }
  .body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px var(--gutter) var(--gutter);
  }
  /* Sync now, at the top right of the body: where a player who misses a game from another device looks. */
  .sync {
    align-self: flex-end;
    margin-bottom: -4px;
    /* Opaque like the tiles: the words sit over the backdrop picture. */
    padding-left: 10px;
    background: var(--mc-fill-paper);
    --sync-chip-text: var(--mc-text-ink);
  }
  .content {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 12px;
  }
  mc-stats-list,
  mc-stats-matchup-grid {
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
  mc-empty-state {
    padding-top: 40px;
  }
`;
