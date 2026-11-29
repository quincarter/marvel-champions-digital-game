import { html, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { StatsElement } from "../shared/StatsElement.js";
import { McStatsOverviewStyles } from "./mc-stats-overview.styles.js";
import type { McStatsOverviewProps, StatsTileModel } from "./mc-stats-overview.types.js";

/**
 * # Stats Overview
 * The first tab: the record, how you lose, the figures of each game, the favorite hero and villain and the small facts, as
 * tiles of a column grid (`tile:<id>` focus stops, nothing to press). Which tile stands where is CSS: the favorite hero
 * stands tall at the left on a wide screen, a banner on a narrow one.
 *
 * @element mc-stats-overview
 * @prop tiles - The tiles in order (`StatsTileModel`).
 */
export class McStatsOverview extends StatsElement implements McStatsOverviewProps {
  static override styles = McStatsOverviewStyles;

  static override properties: PropertyDeclarations = { tiles: { attribute: false } };

  declare tiles: readonly StatsTileModel[];

  constructor() {
    super();
    this.tiles = [];
  }

  #tile(tile: StatsTileModel) {
    const stop = `tile:${tile.id}`;
    switch (tile.kind) {
      case "record":
        return html`<mc-stat-tile
          variant="record"
          data-kind="record"
          .stop=${stop}
          .label=${tile.caption}
          .record=${tile.record}
          .rate=${tile.rate}
          .fraction=${tile.fraction}
          .detail=${tile.detail}
        ></mc-stat-tile>`;
      case "split":
        return html`<mc-stat-tile
          variant="split"
          data-kind="split"
          .stop=${stop}
          .label=${tile.label}
          .parts=${tile.parts}
          .summary=${tile.summary}
          .detail=${tile.detail}
        ></mc-stat-tile>`;
      case "figures":
        return html`<mc-stat-tile
          variant="figures"
          data-kind="figures"
          .stop=${stop}
          .label=${tile.label}
          .lines=${tile.lines}
        ></mc-stat-tile>`;
      case "portrait":
        return html`<mc-stat-tile
          variant="portrait"
          data-kind="portrait"
          .stop=${stop}
          .layout=${tile.hero ? "hero" : "stack"}
          .label=${tile.label}
          .name=${tile.name}
          .detail=${tile.detail}
          .extra=${tile.extra}
          .picture=${tile.picture}
        ></mc-stat-tile>`;
      case "small":
        return html`<mc-stat-tile
          variant="small"
          data-kind="small"
          .stop=${stop}
          .label=${tile.label}
          .value=${tile.value}
          .detail=${tile.detail}
        ></mc-stat-tile>`;
    }
  }

  override render() {
    const showcase = this.tiles.some((tile) => tile.kind === "portrait" && tile.hero);
    return html`<div class=${showcase ? "grid showcase" : "grid"}>
      ${repeat(
        this.tiles,
        (tile) => tile.id,
        (tile) => this.#tile(tile),
      )}
    </div>`;
  }
}
