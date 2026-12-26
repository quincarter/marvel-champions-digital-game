import { html, LitElement, nothing, svg, type PropertyDeclarations } from "lit";
import { EntranceController } from "../../shared/entrance.controller.js";
import { EntranceStyles } from "../../shared/entrance.styles.js";
import type { ShardMomentShard, ShardsMomentModel } from "../../../../view/campaign-moment/moment.types.js";
import { McMomentShardsStyles } from "./mc-moment-shards.styles.js";

/** The crystal's width and height in its own units, and how far the shards stand apart. */
const WIDTH = 200;
const GAP = 5;

/**
 * Shard `index` of `count`: a slice of one long hexagonal crystal, pulled a little apart from its neighbours, with the
 * lit face that makes it read as cut glass.
 */
export function shardShape(index: number, count: number): { readonly body: string; readonly facet: string } {
  const at = (step: number) => (WIDTH * step) / count;
  const topAt = (x: number) => 4 + Math.abs(x - WIDTH / 2) * 0.55;
  const bottomAt = (x: number) => 160 - Math.abs(x - WIDTH / 2) * 0.55;
  const left = at(index) + GAP / 2;
  const right = at(index + 1) - GAP / 2;
  const mid = (left + right) / 2;
  // The crystal's point sits in whichever shard holds the middle.
  const peak = left < WIDTH / 2 && right > WIDTH / 2;
  const top = peak ? ` L${WIDTH / 2} ${topAt(WIDTH / 2)}` : "";
  const foot = peak ? ` L${WIDTH / 2} ${bottomAt(WIDTH / 2)}` : "";
  return {
    body: `M${left} ${topAt(left)}${top} L${right} ${topAt(right)} L${right} ${bottomAt(right)}${foot} L${left} ${bottomAt(left)}Z`,
    facet: `M${left} ${topAt(left)} L${mid} ${topAt(mid) + 22} L${mid} ${bottomAt(mid) - 8} L${left} ${bottomAt(left)}Z`,
  };
}

/**
 * # Campaign moment: the M'Kraan shards
 * Age of Apocalypse's missions (#1682) as one crystal split in four, a shard a mission: gold where it was won, dark and
 * cracked where it was lost, an outline where not played. The shards fly together and this scenario's one lights. Each
 * is named under the picture, with the Overseers.
 *
 * @element mc-moment-shards
 * @prop model - `ShardsMomentModel`.
 * @attr entering - While the shards gather, set by the entrance.
 */
export class McMomentShards extends LitElement {
  static override styles = [EntranceStyles, McMomentShardsStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: ShardsMomentModel | null;

  readonly #entrance = new EntranceController(this, { durationMs: 2400 });

  constructor() {
    super();
    this.model = null;
  }

  protected override willUpdate(): void {
    if (this.model) this.#entrance.play(this.model.reducedMotion, this.model.key);
  }

  #shard(shard: ShardMomentShard, index: number, count: number) {
    const shape = shardShape(index, count);
    return svg`<g class="shard" data-state=${shard.state} ?data-newest=${shard.newest}
      style="--i:${index};--from:${(index - (count - 1) / 2) * 22}px">
      <path class="body" d=${shape.body}></path>
      ${shard.state === "unplayed" ? nothing : svg`<path class="facet" d=${shape.facet}></path>`}
      ${
        shard.state === "lost"
          ? svg`<path class="crack" d="M${(WIDTH * (index + 0.3)) / count} 56l12 18l-10 12l14 22"></path>`
          : nothing
      }
      <text x=${(WIDTH * (index + 0.5)) / count} y="88">${index + 1}</text>
    </g>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<section aria-labelledby="heading">
      <h2 id="heading">${m.heading.toLocaleUpperCase()}</h2>
      <p class="summary">${m.summary}</p>
      <div class="stage" role="img" aria-label=${m.pictureLabel}>
        <svg viewBox="-6 0 212 164" aria-hidden="true">
          ${m.shards.map((shard, index) => this.#shard(shard, index, m.shards.length))}
        </svg>
      </div>
      <ol class="missions mc-enter-rows">
        ${m.shards.map(
          (shard) =>
            html`<li data-state=${shard.state} ?data-newest=${shard.newest}>
              <span class="name">${shard.name}</span> <span class="state">${shard.stateText}</span>
            </li>`,
        )}
      </ol>
      ${m.overseer ? html`<p class="overseer">${m.overseer}</p>` : nothing}
      ${m.earlierOverseers ? html`<p class="overseer">${m.earlierOverseers}</p>` : nothing}
      ${m.note ? html`<p class="note">${m.note}</p>` : nothing}
    </section>`;
  }
}
