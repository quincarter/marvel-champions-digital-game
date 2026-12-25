import { nothing, svg } from "lit";
import { groundsOf, randomOf, ridgeOf, skylineOf, type MapGround } from "../../../../view/campaign-map-scenery.js";
import type { MapScenery } from "./setting.js";

/** Snowed peaks, one ridge behind another. */
function mountains(ground: MapGround, seed: number, peaks: number) {
  const random = randomOf(seed);
  const far = ridgeOf(ground, 0.92, peaks, random);
  const near = ridgeOf(ground, 0.5, peaks - 1, random);
  return svg`<path class="far" d=${far.body}></path><path class="snow dim" d=${far.snow}></path>
    <path class="near" d=${near.body}></path><path class="snow" d=${near.snow}></path>`;
}

/** New York with a Hydra banner on its tallest roofs, and searchlights looking for whoever is still fighting. */
function occupiedCity(ground: MapGround) {
  const random = randomOf(3);
  const wide = ground.right - ground.left;
  const block = Math.min(64, wide / 6);
  const far = skylineOf(ground, 0.95, block * 0.8, random);
  const near = skylineOf(ground, 0.6, block, random);
  const tallest = [...far.roofs].sort((a, b) => a.y - b.y).slice(0, 3);
  const beam = (ground.base - ground.top) * 1.5;
  return svg`${[0.22, 0.78].map(
    (share, index) =>
      svg`<g transform=${`translate(${ground.left + wide * share} ${ground.base})`}
        ><path class=${`beam ${index === 0 ? "left" : "right"}`} d=${`M0 0L${-beam * 0.09} ${-beam}H${beam * 0.09}Z`}></path></g>`,
  )}<path class="far" d=${far.body}></path><path class="panes" d=${far.windows[0]}></path>
    ${tallest.map(({ x, y, width }) => {
      const cloth = width * 0.46;
      return svg`<path class="banner" d=${`M${x + (width - cloth) / 2} ${y + 6}h${cloth}v${cloth * 2.1}l${-cloth / 2} ${-cloth * 0.4}l${-cloth / 2} ${cloth * 0.4}Z`}></path>
        <circle class="crest" cx=${x + width / 2} cy=${y + 6 + cloth * 0.75} r=${cloth * 0.26}></circle>`;
    })}
    <path class="near" d=${near.body}></path><path class="panes" d=${near.windows[0]}></path>
    <path class="panes flicker" d=${near.windows[1]}></path>`;
}

/** An island prison in dark water. */
function island(ground: MapGround) {
  const { left, right, base, top, foot, node } = ground;
  const tall = base - top;
  const sea = base - tall * 0.3;
  const half = Math.min((right - left) * 0.42, node.r * 1.7);
  const wall = tall * 0.2;
  const rock = `M${node.x - half} ${sea + 6}L${node.x - half * 0.8} ${sea - tall * 0.13}L${node.x + half * 0.75} ${sea - tall * 0.15}L${node.x + half} ${sea + 6}Z`;
  const keep = sea - tall * 0.12;
  const tower = (x: number, width: number, height: number) =>
    `M${x} ${keep}v${-height}l${width / 2} ${-width * 0.7}l${width / 2} ${width * 0.7}v${height}Z`;
  return svg`<path class="far" d=${`M${node.x - half * 0.7} ${keep}v${-wall}h${half * 1.4}v${wall}Z${tower(node.x - half * 0.72, half * 0.24, wall * 2.4)}${tower(node.x + half * 0.44, half * 0.28, wall * 3)}`}></path>
    <path class="near" d=${rock}></path>
    <path class="sea" d=${`M${left} ${sea}H${right}V${foot}H${left}Z`}></path>
    ${[0.2, 0.45, 0.72].map(
      (share, index) =>
        svg`<path class=${`wave w${index}`} d=${`M${left} ${sea + (base - sea) * share}H${right}`}></path>`,
    )}`;
}

/** The White House, red, on its own shore, with the stone's light coming off it in rings. */
function redHouse(ground: MapGround, dusk: boolean) {
  const { base, top, left, right, foot, node } = ground;
  const tall = base - top;
  const half = Math.min((right - left) * 0.44, node.r * 2);
  const lawn = base - tall * 0.1;
  const wall = Math.min(tall * 0.24, half * 0.5);
  const front = half * 0.42;
  const columns = Array.from({ length: 6 }, (_, index) => node.x - front * 0.86 + (index * front * 1.72) / 5);
  return svg`${dusk ? svg`<rect class="dusk" x=${left} y=${top + tall * 0.2} width=${right - left} height=${foot - top}></rect>` : nothing}
    ${[1.35, 1.8, 2.35, 3].map(
      (share, index) => svg`<circle class=${`stone s${index}`} cx=${node.x} cy=${node.y} r=${node.r * share}></circle>`,
    )}
    <path class="wings" d=${`M${node.x - half} ${lawn + 4}v${-wall}h${half * 2}v${wall}Z`}></path>
    <path class="house" d=${`M${node.x - front} ${lawn + 4}v${-wall * 1.12}l${front} ${-wall * 0.4}l${front} ${wall * 0.4}v${wall * 1.12}Z`}></path>
    <path class="columns" d=${columns.map((x) => `M${x} ${lawn}v${-wall * 1.02}`).join("")}></path>
    <path class="near" d=${`M${node.x - half * 1.5} ${foot}Q${node.x - half * 1.3} ${lawn} ${node.x - half * 0.8} ${lawn}H${right}V${foot}Z`}></path>`;
}

/** Snow over the mountains, on two sheets that fall at different speeds. */
const FLAKES = (() => {
  const random = randomOf(12);
  return Array.from({ length: 90 }, () => ({ x: random(), y: random(), r: 0.8 + random() * 1.8 }));
})();

/**
 * America as Hydra remakes it: cold mountains where the stone is taken, then New York under its flag, the island where Zola
 * works and the Red House. The sky turns from winter blue to red on the way.
 */
export const hydraAmerica: MapScenery = (layout) => {
  const grounds = groundsOf(layout);
  const [lab, road, city, prison, house] = grounds;
  if (!lab || !road || !city || !prison || !house) return svg``;
  const wide = layout.shape === "wide";
  const snowed = wide ? { width: road.right, height: layout.height } : { width: layout.width, height: road.base };
  const sheet = (turn: number) =>
    FLAKES.filter((_, index) => index % 2 === turn).flatMap((flake) =>
      // Drawn twice, one sheet above the other, so the fall has no end.
      [0, -1].map(
        (over) =>
          svg`<circle cx=${flake.x * snowed.width} cy=${(flake.y + over) * snowed.height} r=${flake.r}></circle>`,
      ),
    );
  // Far to near: a tall map's places come nearer down the page, a wide one's city stands in front of its neighbours.
  const ground = wide
    ? [
        island({ ...prison, right: house.right }),
        redHouse(house, false),
        mountains({ ...lab, right: road.right }, 7, 5),
        occupiedCity(city),
      ]
    : [mountains(lab, 7, 3), mountains(road, 11, 3), occupiedCity(city), island(prison), redHouse(house, true)];
  return svg`${ground}
    <g class="flakes slow" style=${`--fall:${snowed.height}px`}>${sheet(0)}</g>
    <g class="flakes" style=${`--fall:${snowed.height}px`}>${sheet(1)}</g>`;
};
